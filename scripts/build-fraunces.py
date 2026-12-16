#!/usr/bin/env python3
"""Build the five self-hosted Fraunces heading subsets.

The variable source is instanced to the two weights the heading scale uses
(500 and 600) at a fixed display optical size (opsz 72), with the unused SOFT
and WONK axes pinned at their defaults. Each language is then subset with
pyftsubset and saved as WOFF2.
"""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "scripts/fonts/fraunces-variable.ttf"
OUT_DIR = ROOT / "docs/assets/fonts"

OPSZ = 72
WGHT = (500, 600)
LAYOUT_FEATURES = ["kern", "liga", "clig", "calt", "locl", "mark", "mkmk", "ccmp"]

CHARSETS = {
    "en": ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~§©·×ßäçéñü–—’“”•…€',
    "de": ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~§©·ÄÖ×Üßäçéñöüẞ–—’“”„•…€',
    "es": ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~¡§©«·»¿ÁÉÍÑÓ×ÚÜßáäçéíñóúü–—’“”•…€',
    "fr": ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~§©«·»ÀÂÆÇÈÉÊËÎÏÔ×ÙÛÜßàâäæçèéêëîïñôùûüÿŒœŸ–—’“”•…€',
    "tr": ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~§©«·»ÂÇÎÖ×ÛÜßâäçéîñöûüĞğİıŞş–—’“”•…€',
}


def build(lang: str) -> int:
    font = TTFont(SOURCE)
    instantiateVariableFont(
        font,
        {"opsz": OPSZ, "wght": WGHT, "SOFT": 0, "WONK": 1},
        inplace=True,
    )

    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = LAYOUT_FEATURES
    options.hinting = True

    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=[ord(ch) for ch in CHARSETS[lang]])
    subsetter.subset(font)

    out = OUT_DIR / f"fraunces-{lang}.woff2"
    font.flavor = "woff2"
    font.save(out)
    return out.stat().st_size


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for lang in CHARSETS:
        size = build(lang)
        print(f"{lang}: {size} bytes")


if __name__ == "__main__":
    main()
