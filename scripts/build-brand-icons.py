from PIL import Image

SRC = "assets-src/brand/orb-source.jpg"
OUT = "docs/assets/img/icons/"

img = Image.open(SRC).convert("RGB")

for name, size in [
    ("icon-1024.png", 1024),
    ("icon-512.png", 512),
    ("icon-192.png", 192),
    ("apple-touch-icon.png", 180),
]:
    img.resize((size, size), Image.LANCZOS).save(OUT + name, "PNG", optimize=True)

print("icons written")
