#!/usr/bin/env python3
"""Download the site's fonts (Latin subset, woff2) from Google Fonts into public/fonts/.

Run once, or when the fonts change; commit the files. Standard library only.
"""
import http.client
import os
import re
import ssl
import time
import urllib.error
import urllib.request

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
CSS_URL = ("https://fonts.googleapis.com/css2?family=Antonio:wght@700&family=Roboto:wght@400;500;700"
           "&family=Roboto+Condensed:wght@700&display=swap")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "fonts")


def context():
    # python.org builds on macOS ship without certificates; use the system bundle when it is there.
    if os.path.exists("/etc/ssl/cert.pem"):
        return ssl.create_default_context(cafile="/etc/ssl/cert.pem")
    return ssl.create_default_context()


def get(url, tries=4):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for n in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=30, context=context()) as r:
                if r.status != 200:
                    raise SystemExit("%s answered HTTP %s" % (url, r.status))
                data = r.read()
                clen = r.headers.get("Content-Length")
                if clen and int(clen) != len(data):
                    raise OSError("short read from %s" % url)
                return data, r.headers.get("Content-Type", "")
        except (urllib.error.URLError, http.client.HTTPException, OSError):
            if n == tries - 1:
                raise
            time.sleep(1 + n)


def check_font(name, url, data, ctype):
    if not url.startswith("https://fonts.gstatic.com/"):
        raise SystemExit("%s: refusing a font URL outside fonts.gstatic.com: %s" % (name, url))
    if "font" not in ctype and "octet-stream" not in ctype:
        raise SystemExit("%s: unexpected Content-Type %r from %s" % (name, ctype, url))
    if data[:4] != b"wOF2":
        raise SystemExit("%s: not a woff2 file (starts %r) from %s" % (name, data[:4], url))
    if not 5 * 1024 <= len(data) <= 500 * 1024:
        raise SystemExit("%s: implausible size %d bytes from %s" % (name, len(data), url))


def save(path, data):
    tmp = path + ".part"
    with open(tmp, "wb") as f:
        f.write(data)
    os.replace(tmp, path)


def main():
    css = get(CSS_URL)[0].decode("utf-8")
    faces = {}
    for m in re.finditer(r"/\*\s*([\w-]+)\s*\*/\s*@font-face\s*\{(.*?)\}", css, re.S):
        if m.group(1) != "latin":
            continue
        body = m.group(2)
        fam = re.search(r"font-family:\s*'([^']+)'", body)
        wt = re.search(r"font-weight:\s*(\d+)", body)
        url = re.search(r"url\((https://[^)]+\.woff2)\)", body)
        if not (fam and wt and url):
            raise SystemExit("could not read a latin @font-face block from Google's CSS: %r" % body.strip()[:200])
        faces[(fam.group(1), wt.group(1))] = url.group(1)
    # Google serves Roboto as one variable file for 400 to 700, so it is saved once.
    names = {("Antonio", "700"): "antonio-700", ("Roboto", "400"): "roboto",
             ("Roboto", "500"): "roboto", ("Roboto", "700"): "roboto",
             ("Roboto Condensed", "700"): "roboto-condensed-700"}
    os.makedirs(OUT, exist_ok=True)
    done = set()
    for key, name in names.items():
        if key not in faces:
            raise SystemExit("no latin face for %s %s" % key)
        if name in done:
            if faces[key] != faces[("Roboto", "400")] and name == "roboto":
                raise SystemExit("Roboto weights are no longer one file; update names")
            continue
        done.add(name)
        data, ctype = get(faces[key])
        check_font(name, faces[key], data, ctype)
        save(os.path.join(OUT, name + ".woff2"), data)
        print("%-28s %6d bytes  %s" % (name + ".woff2", len(data), faces[key]))


if __name__ == "__main__":
    main()
