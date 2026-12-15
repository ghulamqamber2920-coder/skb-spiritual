#!/usr/bin/env python3
"""Fetch verified free Unsplash photographs to public/guides-images.
Run from project root: python3 scripts/install-guide-photos.py
No Firebase writes. Stops if any source is unavailable; never silently substitutes.
"""
import json, re, subprocess, urllib.request, html, pathlib, tempfile, shutil
ROOT=pathlib.Path(__file__).resolve().parents[1]
photos=json.loads((ROOT/"photo-sources.json").read_text())
dest=ROOT/"public/guides-images"
dest.mkdir(parents=True,exist_ok=True)
headers={"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Safari/537.36"}
with tempfile.TemporaryDirectory() as td:
    tmp=pathlib.Path(td)
    staged=[]
    for p in photos:
        req=urllib.request.Request(p["source"],headers=headers)
        with urllib.request.urlopen(req,timeout=25) as r:
            page=r.read(3_000_000).decode("utf-8","replace")
        if "Unsplash+" in page and "Free to use under the Unsplash License" not in page:
            raise RuntimeError("Source license not confirmed: "+p["source"])
        match=re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)',page,re.I)
        if not match:
            match=re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image',page,re.I)
        if not match: raise RuntimeError("Image metadata unavailable: "+p["source"])
        url=html.unescape(match.group(1))
        if not url.startswith("https://images.unsplash.com/"):
            raise RuntimeError("Unexpected image host: "+url)
        req=urllib.request.Request(url,headers=headers)
        with urllib.request.urlopen(req,timeout=30) as r:
            if not r.headers.get("Content-Type","").startswith("image/"):
                raise RuntimeError("Not an image: "+url)
            raw=r.read(12_000_000)
        if len(raw)<5000 or len(raw)>=12_000_000:raise RuntimeError("Unexpected image size: "+p["source"])
        src=tmp/(p["filename"]+".raw")
        src.write_bytes(raw)
        output=tmp/p["filename"]
        subprocess.run(["sips","-s","format","jpeg","-s","formatOptions","78","--resampleWidth","1200",str(src),"--out",str(output)],check=True,stdout=subprocess.DEVNULL)
        if output.stat().st_size<4000:raise RuntimeError("Image conversion failed")
        staged.append((output,dest/p["filename"]))
        print("Prepared",p["filename"],output.stat().st_size//1024,"KB")
    for source,target in staged:
        shutil.copy2(source,target)
print("All nine images installed in public/guides-images.")
