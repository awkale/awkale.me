"""Move the Tribune Standard site's photos into Contentful (AWK-110).

Uploads every image its pages reference under `assets/images/<folder>/`, points
the pages at them through `/.netlify/images`, and deletes the local copies.
The page furniture at the top of `assets/images/` stays in git.

Dry run is the default. `--apply` uploads, publishes and rewrites.

    set -a; . ./.env; set +a
    python3 scripts/contentful/upload_tribune_standard.py --apply

Asset ids come from the file's path, so a run that stops part way can be rerun.
"""

import hashlib
import json
import mimetypes
import os
import posixpath
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "public/projects/tribune-standard/site"
MANIFEST = Path(__file__).with_name("tribune-standard-images.json")
SPACE = "spaces/3iiyvj5u5c9h/environments/master"
API = f"https://api.contentful.com/{SPACE}"
UPLOADS = f"https://upload.contentful.com/{SPACE}/uploads"
TAG = "tribuneStandard"
LOCALE = "en-US"
PHOTO = re.compile(r"^assets/images/[^/]+/.+\.(?:jpe?g|png|gif)$", re.I)
REFERENCE = re.compile(
    r"""(?P<before>\b(?:src|href)\s*=\s*(?P<q>["'])|url\(\s*(?P<c>["']?))"""
    r"""(?P<url>(?(q)[^"']*?(?=(?P=q))|[^"')]+))"""
)


def references():
    """Yield (file, match, path) for every reference to a local photo."""
    for file in sorted(SITE.rglob("*")):
        if file.suffix not in (".html", ".css"):
            continue
        text = file.read_text(encoding="utf-8", errors="surrogateescape")
        folder = file.parent.relative_to(SITE).as_posix()
        for match in REFERENCE.finditer(text):
            path = posixpath.normpath(posixpath.join(folder, match["url"]))
            if PHOTO.match(path) and (SITE / path).is_file():
                yield file, match, path


def call(method, url, body=None, headers=None, missing_ok=False):
    data = body if isinstance(body, bytes) or body is None else json.dumps(body).encode()
    request = urllib.request.Request(url, data=data, method=method)
    request.add_header("Authorization", f"Bearer {os.environ['CONTENTFUL_MANAGEMENT_TOKEN']}")
    request.add_header("Content-Type", "application/vnd.contentful.management.v1+json")
    for name, value in (headers or {}).items():
        request.add_header(name, str(value))
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request) as response:
                time.sleep(0.12)
                raw = response.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            if error.code == 404 and missing_ok:
                return None
            if error.code == 429 or error.code >= 500:
                time.sleep(2**attempt)
                continue
            sys.exit(f"{method} {url} -> {error.code}\n{error.read().decode()[:800]}")
    sys.exit(f"{method} {url}: gave up after six tries")


def upload(path):
    """Return the published URL of the asset for `path`, creating it if needed."""
    asset_url = f"{API}/assets/ts-{hashlib.sha1(path.encode()).hexdigest()[:24]}"
    asset = call("GET", asset_url, missing_ok=True)
    if asset is None:
        stored = call("POST", UPLOADS, (SITE / path).read_bytes(), {"Content-Type": "application/octet-stream"})
        file = {
            "contentType": mimetypes.guess_type(path)[0],
            "fileName": posixpath.basename(path),
            "uploadFrom": {"sys": {"type": "Link", "linkType": "Upload", "id": stored["sys"]["id"]}},
        }
        title = "Tribune Standard: " + path.removeprefix("assets/images/")
        asset = call(
            "PUT",
            asset_url,
            {
                "fields": {"title": {LOCALE: title}, "file": {LOCALE: file}},
                "metadata": {"tags": [{"sys": {"type": "Link", "linkType": "Tag", "id": TAG}}]},
            },
        )
    if "url" not in asset["fields"]["file"][LOCALE]:
        call("PUT", f"{asset_url}/files/{LOCALE}/process", headers={"X-Contentful-Version": asset["sys"]["version"]})
        for _ in range(60):
            asset = call("GET", asset_url)
            if "url" in asset["fields"]["file"][LOCALE]:
                break
            time.sleep(1)
        else:
            sys.exit(f"{path}: Contentful never finished processing it")
    if "publishedVersion" not in asset["sys"]:
        call("PUT", f"{asset_url}/published", headers={"X-Contentful-Version": asset["sys"]["version"]})
    return "https:" + asset["fields"]["file"][LOCALE]["url"]


def main():
    found = list(references())
    paths = sorted({path for _, _, path in found})
    size = sum((SITE / p).stat().st_size for p in paths)
    print(f"{len(paths)} photos ({size / 1e6:.1f} MB), {len(found)} references")
    if "--apply" not in sys.argv:
        print("dry run: nothing uploaded or changed. --apply to do it.")
        return
    if not os.environ.get("CONTENTFUL_MANAGEMENT_TOKEN"):
        sys.exit("CONTENTFUL_MANAGEMENT_TOKEN is not set")

    if call("GET", f"{API}/tags/{TAG}", missing_ok=True) is None:
        sys_block = {"id": TAG, "type": "Tag", "visibility": "public"}
        call("PUT", f"{API}/tags/{TAG}", {"name": "tribune-standard", "sys": sys_block})

    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    for number, path in enumerate(paths, 1):
        manifest[path] = upload(path)
        MANIFEST.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")
        if number % 25 == 0 or number == len(paths):
            print(f"  {number}/{len(paths)} published", flush=True)

    edits = {}
    for file, match, path in found:
        edits.setdefault(file, []).append((match.span("url"), manifest[path]))
    for file, spans in edits.items():
        text = file.read_text(encoding="utf-8", errors="surrogateescape")
        for (start, end), url in reversed(spans):
            text = text[:start] + "/.netlify/images?url=" + urllib.parse.quote(url, safe="") + text[end:]
        file.write_text(text, encoding="utf-8", errors="surrogateescape")

    removed = [f for f in SITE.rglob("*") if PHOTO.match(f.relative_to(SITE).as_posix())]
    for file in removed:
        file.unlink()
    print(f"rewrote {len(edits)} files, removed {len(removed)} local photos")


if __name__ == "__main__":
    main()
