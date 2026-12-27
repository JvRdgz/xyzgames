import importlib.util
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

spec = importlib.util.spec_from_file_location('heartbeat', Path(__file__).parents[1] / 'tools/healthchecks-heartbeat.py')
heartbeat = importlib.util.module_from_spec(spec)
spec.loader.exec_module(heartbeat)
URL = 'https://hc-ping.com/12345678-1234-1234-1234-123456789abc'


class HeartbeatTests(unittest.TestCase):
    def test_unhealthy_vps_never_sends_success(self):
        with patch.object(heartbeat, 'load_url', return_value=URL), patch.object(heartbeat, 'healthy', return_value=False), patch.object(heartbeat, 'send_ping') as send:
            self.assertEqual(heartbeat.main([]), 3)
            send.assert_not_called()

    def test_wrong_health_output_is_not_healthy(self):
        with patch.object(heartbeat.subprocess, 'run', return_value=Mock(returncode=0, stdout='not the health response')):
            self.assertFalse(heartbeat.healthy())
        with patch.object(heartbeat.subprocess, 'run', side_effect=subprocess.TimeoutExpired('health', 25)):
            self.assertFalse(heartbeat.healthy())

    def test_unknown_check_http_200_is_not_accepted(self):
        response = Mock(status=200)
        response.read.return_value = b'OK (not found)'
        opener = Mock()
        opener.open.return_value.__enter__ = Mock(return_value=response)
        opener.open.return_value.__exit__ = Mock(return_value=False)
        with patch.object(heartbeat, 'build_opener', return_value=opener), self.assertRaises(ValueError):
            heartbeat.send_ping(URL)

    def test_healthy_sends_only_one_empty_post(self):
        response = Mock(status=200)
        response.read.return_value = b'OK'
        opener = Mock()
        opener.open.return_value.__enter__ = Mock(return_value=response)
        opener.open.return_value.__exit__ = Mock(return_value=False)
        with patch.object(heartbeat, 'build_opener', return_value=opener):
            heartbeat.send_ping(URL)
        request = opener.open.call_args.args[0]
        self.assertEqual(request.method, 'POST')
        self.assertEqual(request.data, b'')
        opener.open.assert_called_once()

    def test_delivery_error_does_not_log_secret_url(self):
        with patch.object(heartbeat, 'load_url', return_value=URL), patch.object(heartbeat, 'healthy', return_value=True), patch.object(heartbeat, 'send_ping', side_effect=ValueError(URL)), patch('builtins.print') as output:
            self.assertEqual(heartbeat.main([]), 4)
            self.assertNotIn(URL, str(output.call_args_list))

    def test_private_url_only_and_no_redirects(self):
        with tempfile.TemporaryDirectory() as tmp:
            config = Path(tmp) / 'config.json'
            config.write_text(json.dumps({'pingUrl': URL}))
            config.chmod(0o600)
            self.assertEqual(heartbeat.load_url(config), URL)
            for url in [URL + '/fail', URL + '?key=secret', URL.replace('https:', 'http:'), URL.replace('hc-ping.com', 'other.example')]:
                config.write_text(json.dumps({'pingUrl': url}))
                with self.assertRaises(ValueError):
                    heartbeat.load_url(config)
            config.write_text(json.dumps({'pingUrl': URL}))
            config.chmod(0o644)
            with self.assertRaises(ValueError):
                heartbeat.load_url(config)
        self.assertIsNone(heartbeat.NoRedirect().redirect_request(None, None, 302, '', {}, 'https://other.example'))


if __name__ == '__main__':
    unittest.main()
