"""Usage: python3 tests/offline_build.py  (builds the whole site into public/ from tests/fixtures/, never touching the network)."""
import pathlib
import sys
import urllib.error
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import build  # noqa: E402

FIXTURES = ROOT / "tests" / "fixtures"
OWN = {"/headlines.json": "headlines.json", "/schedules.json": "schedules.json", "/odds.json": "odds.json"}


def offline_fetch(url, tries=3, limit=60):
    """The live site's own data files come from the saved copies; everything else is unreachable."""
    parts = urllib.parse.urlsplit(url)
    base = urllib.parse.urlsplit(build.SITE["url"])
    if (parts.scheme, parts.netloc) == (base.scheme, base.netloc) and parts.path in OWN:
        return (FIXTURES / OWN[parts.path]).read_bytes()
    raise urllib.error.URLError("offline")


if __name__ == "__main__":
    build.fetch = offline_fetch
    build.main()
