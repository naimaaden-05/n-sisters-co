from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"

if DIST.exists():
    shutil.rmtree(DIST)

DIST.mkdir()

shutil.copy2(
    ROOT / "index.html",
    DIST / "index.html"
)

shutil.copytree(
    ROOT / "static",
    DIST / "static"
)

print("Public storefront ready at dist/")
