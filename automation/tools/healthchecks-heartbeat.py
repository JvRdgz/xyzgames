#!/usr/bin/env python3
"""Send a private heartbeat only after the fixed VPS health check passes."""

import argparse
import json
import re
import stat
import subprocess
import sys
from pathlib import Path
from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

CONFIG = Path('/opt/xyz-games/offsite/heartbeat.json')
PING_URL = re.compile(r'https://hc-ping\.com/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def load_url(path=CONFIG):
    if stat.S_IMODE(path.stat().st_mode) & 0o077:
        raise ValueError('private_config_permissions_required')
    value = json.loads(path.read_text()).get('pingUrl', '')
    if not isinstance(value, str) or not PING_URL.fullmatch(value):
        raise ValueError('invalid_ping_url')
    return value


def healthy():
    try:
        result = subprocess.run(
            ['/usr/local/sbin/xyz-games-health'],
            capture_output=True, text=True, timeout=25, check=False,
        )
        return result.returncode == 0 and result.stdout.strip() == 'XYZ_HEALTHY'
    except (OSError, subprocess.TimeoutExpired):
        return False


def send_ping(url):
    # No logs or secrets in the body; no credentials in process arguments.
    request = Request(url, data=b'', method='POST', headers={'User-Agent': 'XYZ-Games-heartbeat/1'})
    with build_opener(NoRedirect()).open(request, timeout=10) as response:
        # Healthchecks can return HTTP 200 with "OK (not found)". That is not success.
        if response.status != 200 or response.read(64).strip() != b'OK':
            raise ValueError('heartbeat_not_accepted')


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check-health', action='store_true', help='Check VPS health without sending a ping')
    args = parser.parse_args(argv)
    try:
        url = None if args.check_health else load_url()
    except (OSError, ValueError, TypeError, AttributeError):
        print('{"heartbeat":"configuration_invalid"}')
        return 2
    if not healthy():
        # Missing signals trigger the external grace period, including total VPS outages.
        # Brief backup/deployment restarts do not send an immediate failure alert.
        print('{"heartbeat":"withheld","healthy":false}')
        return 3
    if args.check_health:
        print('{"healthy":true,"sent":false}')
        return 0
    try:
        send_ping(url)
    except (OSError, URLError, ValueError):
        # Exception strings can contain the secret URL. Never print them.
        print('{"heartbeat":"delivery_failed"}')
        return 4
    print('{"heartbeat":"accepted","healthy":true}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
