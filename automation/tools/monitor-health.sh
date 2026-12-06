#!/usr/bin/env bash
set -euo pipefail
# Fixed read-only command, root-owned; no input or caller-selected arguments.
status=$(docker inspect --format '{{.State.Health.Status}} {{.State.Running}}' xyz-automation-automation-1)
[ "$status" = 'healthy true' ] || exit 1
docker exec xyz-automation-automation-1 node --input-type=module -e '
import {DatabaseSync} from "node:sqlite";
const db=new DatabaseSync("/state/home/.n8n/database.sqlite",{readOnly:true});
const r=db.prepare("SELECT active FROM workflow_entity WHERE id=?").get("xyzGamesPipeline");db.close();
if(r?.active!==1)process.exit(1);
const r2=await fetch("http://127.0.0.1:8765/health",{signal:AbortSignal.timeout(10000)});if(!r2.ok)process.exit(1);
console.log("XYZ_HEALTHY");
' 2>/dev/null
