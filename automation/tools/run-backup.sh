#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
backup_status=0
if ./xyz backup; then
  # Only rotate archives produced by this backup job, after a new successful copy.
  find "$PWD/backups" -maxdepth 1 -type f -name 'xyz-state-*.tar.gz' -mtime +13 -delete
  backup_action=backup_created
  backup_message='XYZ Games: copia local diaria creada. Se conservan 14 días de copias en el VPS.'
  if [ -f offsite/ENABLED ]; then
    archive=$(ls -1t backups/xyz-state-*.tar.gz | head -n 1)
    if bash tools/upload-offsite.sh "${archive##*/}"; then
      backup_message='XYZ Games: copia diaria local y copia cifrada en Google Drive creadas y verificadas.'
    else
      backup_status=1
      backup_action=backup_offsite_failed
      backup_message='XYZ Games: copia local creada, pero ha fallado la copia cifrada en Google Drive. Revisar la conexión o el espacio disponible.'
    fi
  fi
else
  backup_status=1
  backup_action=backup_failed
  backup_message='XYZ Games: ha fallado la copia local diaria. Revisar xyz-games-backup.service en el VPS.'
fi
# A one-off process also records/delivers the alert if the main container is stopped.
docker compose run --rm -T --no-deps --entrypoint node \
  -e "XYZ_BACKUP_ACTION=$backup_action" -e "XYZ_BACKUP_MESSAGE=$backup_message" \
  automation --input-type=module -e '
    import {config} from "./runtime/lib/config.mjs";
    import {Store} from "./runtime/lib/store.mjs";
    import {Pipeline} from "./runtime/pipeline.mjs";
    const cfg=config(), store=new Store("/state/pipeline.sqlite");
    try {
      store.event(null,process.env.XYZ_BACKUP_ACTION,process.env.XYZ_BACKUP_MESSAGE);
      const result=await new Pipeline(cfg,store).notify();
      console.log(JSON.stringify({eventRecorded:true,delivered:result.delivered}));
    } finally {store.close();}
  '
exit "$backup_status"
