"""Write gallery thumbnails to thumbs/ (needs Pillow). Run after adding photos.

Each gallery-NNN.jpg gets two WebP sizes (phone, desktop); panoramas shown full width get larger ones.
Colour profiles are kept so thumbnails match the originals; other metadata is dropped.
"""
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).parent
OUT = ROOT / "thumbs"
WIDE = set(re.findall(r'class="frame wide[^"]*"[^>]*><a class="photo" href="(gallery-\d+)\.jpg', (ROOT / "index.html").read_text()))


def make(path):
    todo = [w for w in ((1100, 1800) if path.stem in WIDE else (600, 960)) if not (OUT / f"{path.stem}-{w}.webp").exists()]
    if not todo:
        return
    with Image.open(path) as src:
        icc = src.info.get("icc_profile")
        im = ImageOps.exif_transpose(src).convert("RGB")
    for w in todo:
        size = (w, round(im.height * w / im.width))
        im.resize(size, Image.LANCZOS).save(OUT / f"{path.stem}-{w}.webp", quality=82, method=5, icc_profile=icc, exif=b"")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    with ThreadPoolExecutor() as pool:
        list(pool.map(make, sorted(ROOT.glob("gallery-*.jpg"))))
