import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { canonical } from './config.mjs';

export class Store {
  constructor(file = ':memory:') {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, source_key TEXT UNIQUE, title_key TEXT UNIQUE,
        state TEXT NOT NULL, data TEXT NOT NULL, attempts TEXT NOT NULL DEFAULT '{}', next_at INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS posts(job_id TEXT, network TEXT, state TEXT NOT NULL, data TEXT NOT NULL,
        updated_at INTEGER NOT NULL, PRIMARY KEY(job_id,network));
      CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, job_id TEXT, action TEXT, message TEXT,
        delivered INTEGER DEFAULT 0, attempts INTEGER DEFAULT 0, next_at INTEGER DEFAULT 0, created_at INTEGER);
      CREATE TABLE IF NOT EXISTS operations(id TEXT PRIMARY KEY, stage TEXT, status TEXT, result TEXT, created_at INTEGER, updated_at INTEGER);
      CREATE UNIQUE INDEX IF NOT EXISTS one_operation ON operations(status) WHERE status='running';
      CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY,value TEXT NOT NULL);`);
    if(!this.db.prepare('PRAGMA table_info(events)').all().some(c=>c.name==='muted'))this.db.exec('ALTER TABLE events ADD COLUMN muted INTEGER NOT NULL DEFAULT 0');
  }
  close() { this.db.close(); }
  recover() {
    this.db.prepare("UPDATE operations SET status='interrupted', result='{}', updated_at=? WHERE status='running'").run(Date.now());
    this.db.prepare("UPDATE posts SET state='uncertain', updated_at=? WHERE state='creating'").run(Date.now());
  }
  get(key, fallback = null) { const row = this.db.prepare('SELECT value FROM kv WHERE key=?').get(key); return row ? JSON.parse(row.value) : fallback; }
  set(key, value) { this.db.prepare('INSERT OR REPLACE INTO kv VALUES(?,?)').run(key, JSON.stringify(value)); }
  insert(candidate) {
    const sourceKey = new URL(candidate.sourceUrl || candidate.url).href;
    const id = createHash('sha256').update(sourceKey).digest('hex').slice(0, 20);
    const now = Date.now();
    this.db.prepare('INSERT OR IGNORE INTO jobs(id,source_key,state,data,created_at,updated_at) VALUES(?,?,?,?,?,?)')
      .run(id, sourceKey, 'discovered', JSON.stringify(candidate), now, now);
    return this.job(id);
  }
  job(id) { const r = this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id); return r ? { ...r, data: JSON.parse(r.data), attempts: JSON.parse(r.attempts) } : null; }
  jobs(states, limit = 1) {
    return this.db.prepare(`SELECT id FROM jobs WHERE state IN (${states.map(() => '?').join(',')}) AND next_at<=? ORDER BY updated_at,created_at,id LIMIT ?`)
      .all(...states, Date.now(), limit).map(x => this.job(x.id));
  }
  update(id, state, patch = {}, nextAt = 0) {
    const job = this.job(id);
    this.db.prepare('UPDATE jobs SET state=?,data=?,next_at=?,updated_at=? WHERE id=?')
      .run(state, JSON.stringify({ ...job.data, ...patch }), nextAt, Date.now(), id);
    return this.job(id);
  }
  claimTitle(id, title) {
    try { this.db.prepare('UPDATE jobs SET title_key=? WHERE id=?').run(canonical(title), id); return true; }
    catch (e) { if (String(e).includes('UNIQUE')) return false; throw e; }
  }
  attempt(id, stage) {
    const job = this.job(id); job.attempts[stage] = (job.attempts[stage] || 0) + 1;
    this.db.prepare('UPDATE jobs SET attempts=? WHERE id=?').run(JSON.stringify(job.attempts), id);
    return job.attempts[stage];
  }
  event(jobId, action, message) {
    return this.db.prepare('INSERT INTO events(job_id,action,message,created_at) VALUES(?,?,?,?)').run(jobId, action, message, Date.now()).lastInsertRowid;
  }
  eventOnce(key,jobId,action,message) {
    this.db.exec('BEGIN IMMEDIATE');
    try {if(this.get(key)){this.db.exec('COMMIT');return false;}this.event(jobId,action,message);this.set(key,true);this.db.exec('COMMIT');return true;}
    catch(e){this.db.exec('ROLLBACK');throw e;}
  }
  muteEvent(id){this.db.prepare('UPDATE events SET muted=1 WHERE id=? AND delivered=0').run(id);}
  muteRoutineEvents(){this.db.exec("UPDATE events SET muted=1 WHERE delivered=0 AND muted=0 AND action NOT IN ('game_validated','complete','task_reply')");}
  pendingEvents(limit = 20) { return this.db.prepare('SELECT * FROM events WHERE delivered=0 AND muted=0 AND next_at<=? ORDER BY id LIMIT ?').all(Date.now(), limit); }
  delivered(id) { this.db.prepare('UPDATE events SET delivered=1 WHERE id=?').run(id); }
  retryEvent(id) { this.db.prepare('UPDATE events SET attempts=attempts+1,next_at=? WHERE id=?').run(Date.now() + 300_000, id); }
  post(id, network) { const r = this.db.prepare('SELECT * FROM posts WHERE job_id=? AND network=?').get(id, network); return r ? { ...r, data: JSON.parse(r.data) } : null; }
  posts(id) { return this.db.prepare('SELECT network FROM posts WHERE job_id=?').all(id).map(r => this.post(id, r.network)); }
  savePost(id, network, state, data) {
    this.db.prepare('INSERT OR REPLACE INTO posts VALUES(?,?,?,?,?)').run(id, network, state, JSON.stringify(data), Date.now());
  }
  operation(id) { const row = this.db.prepare('SELECT * FROM operations WHERE id=?').get(id); return row ? { ...row, result: JSON.parse(row.result || '{}') } : null; }
  operationStart(stage) {
    const id = randomUUID();
    this.db.prepare('INSERT INTO operations VALUES(?,?,?,?,?,?)').run(id, stage, 'running', '{}', Date.now(), Date.now());
    return id;
  }
  operationEnd(id, status, result) { this.db.prepare('UPDATE operations SET status=?,result=?,updated_at=? WHERE id=?').run(status, JSON.stringify(result), Date.now(), id); }
  summary() {
    return { jobs: this.db.prepare('SELECT state,count(*) AS count FROM jobs GROUP BY state').all(),
      posts: this.db.prepare('SELECT state,count(*) AS count FROM posts GROUP BY state').all(),
      pendingNotifications: this.db.prepare('SELECT count(*) AS count FROM events WHERE delivered=0 AND muted=0').get().count };
  }
}
