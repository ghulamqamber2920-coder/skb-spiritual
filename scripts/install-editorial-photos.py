#!/usr/bin/env python3
"""Download individually sourced Unsplash free photos into public/editorial.

Mac: python3 scripts/install-editorial-photos.py
Fetches only from the sources listed in photo-sources.json, checks the visible
license text and image host, transcodes with macOS sips and installs atomically.
No Firebase operations.
"""
import html
import json
import pathlib
import re
import shutil
import subprocess
import tempfile
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
MANIFEST = json.loads((ROOT / "photo-sources.json").read_text())
DEST = ROOT / "public" / "editorial"
HEADER = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Safari/537.36"}

def read(url, size=15_000_000):
    request = urllib.request.Request(url, headers=HEADER)
    with urllib.request.urlopen(request, timeout=35) as response:
        body = response.read(size + 1)
        if len(body) > size:
            raise RuntimeError("Image exceeds size limit: " + url)
        return body, response.headers.get("Content-Type", "")

def image_url(page):
    for tag in re.findall(r'<meta\b[^>]*>', page, re.I):
        if re.search(r'(?:property|name)=[\'\"]og:image[\'\"]', tag, re.I):
            m = re.search(r'content=[\'\"]([^\'\"]+)[\'\"]', tag, re.I)
            if m:
                return html.unescape(m.group(1))
    raise RuntimeError("No official image metadata found")

with tempfile.TemporaryDirectory() as tmp:
    folder = pathlib.Path(tmp)
    staged = []
    for photo in MANIFEST:
        print('Checking', photo['source'])
        page_data, typ = read(photo['source'], size=5_000_000)
        page = page_data.decode('utf-8', errors='replace')
        if 'Free to use under the Unsplash License' not in page:
            raise RuntimeError('Unsplash free license could not be verified: ' + photo['source'])
        url = image_url(page)
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme != 'https' or parsed.netloc != 'images.unsplash.com':
            raise RuntimeError('Unexpected image host: ' + url)
        raw, typ = read(url)
        if not typ.startswith('image/') or len(raw) < 5_000:
            raise RuntimeError('Image download failed: ' + photo['source'])
        input_path = folder / (photo['id'] + '.source')
        output_path = folder / photo['file']
        input_path.write_bytes(raw)
        subprocess.run([
            'sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '78',
            '--resampleWidth', '1200', str(input_path), '--out', str(output_path)
        ], check=True, stdout=subprocess.DEVNULL)
        if not output_path.exists() or output_path.stat().st_size < 5_000:
            raise RuntimeError('Unable to convert ' + photo['file'])
        print('   prepared', photo['file'], f"({output_path.stat().st_size // 1024} KB)")
        staged.append((output_path, photo['file']))
    DEST.mkdir(parents=True, exist_ok=True)
    for item, filename in staged:
        shutil.copy2(item, DEST / filename)
print('Installed all', len(staged), 'photos. No Firebase data was changed.')
