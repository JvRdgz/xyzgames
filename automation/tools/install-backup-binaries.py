"""Install pinned official Linux releases inside the image, never on the Mac."""
import hashlib
import io
from pathlib import Path
import sys
import tarfile
import urllib.request
import zipfile

arch = sys.argv[1]
destination = Path(sys.argv[2] if len(sys.argv) > 2 else '/usr/local/bin')
destination.mkdir(parents=True, exist_ok=True)
checksums = {
    'amd64': {
        'rclone': 'b00f00b3266c3764413afe599d3ec316f6f43b3e0ea8a0bc1d186d2133e46df7',
        'age': '63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd',
    },
    'arm64': {
        'rclone': 'ee169016675e23a69d77240565133ff7dbc9b33d16fa8f7053d4af39f1eaeb78',
        'age': '2d6f8a8c3eb30f365103993601a71fce71e57eeccf6a4c43c42192f899eab436',
    },
}
if arch not in checksums:
    raise SystemExit('Unsupported architecture')

def download(url, expected):
    with urllib.request.urlopen(url, timeout=120) as response:
        data = response.read(150 * 1024 * 1024)
    if hashlib.sha256(data).hexdigest() != expected:
        raise SystemExit('Vendor archive checksum mismatch')
    return data

def save(name, data, executable=True):
    path = destination / name
    path.write_bytes(data)
    path.chmod(0o755 if executable else 0o644)

release = f'rclone-v1.76.0-linux-{arch}'
data = download(f'https://github.com/rclone/rclone/releases/download/v1.76.0/{release}.zip', checksums[arch]['rclone'])
with zipfile.ZipFile(io.BytesIO(data)) as archive:
    save('rclone', archive.read(f'{release}/rclone'))
    save('rclone-README.txt', archive.read(f'{release}/README.txt'), False)

data = download(f'https://github.com/FiloSottile/age/releases/download/v1.4.0/age-v1.4.0-linux-{arch}.tar.gz', checksums[arch]['age'])
with tarfile.open(fileobj=io.BytesIO(data), mode='r:gz') as archive:
    for name in ['age', 'age-keygen', 'age-inspect', 'age-plugin-pq', 'age-plugin-tag', 'age-plugin-tagpq', 'age-plugin-batchpass']:
        save(name, archive.extractfile(f'age/{name}').read())
    save('age-LICENSE.txt', archive.extractfile('age/LICENSE').read(), False)
print(f'Pinned rclone 1.76.0 and age 1.4.0 installed for {arch}.')
