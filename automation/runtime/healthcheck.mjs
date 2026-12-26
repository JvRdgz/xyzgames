try {
  for (const url of ['http://127.0.0.1:5678/healthz/readiness', 'http://127.0.0.1:8765/health']) {
    const response = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!response.ok) process.exit(1);
  }
} catch { process.exit(1); }
