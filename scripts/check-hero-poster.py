#!/usr/bin/env python3
"""Check JPEG quality for the hero fallback and any HTML video posters.

Capture the square canvas immediately after draw(0, 0), before compositing
the site's scrim and mask. Save the RGB image with Pillow at quality=85,
subsampling=0, optimize=True, progressive=True. The first frame and still
then share the same crop, including in portrait orientation.
"""

import argparse
import pathlib
import re
import struct
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCOPE = ROOT / "design-system"

# The ceiling, per quantisation table index, as the file ships. Luma is table
# 0 and chroma table 1 in every baseline and progressive JPEG this repository
# has; an encoder that writes more tables than that is caught by the loop
# rather than by a number listed here.
QUANT_CEILING = {0: 17.33, 1: 26.03}

# Markers that carry a frame header. SOF0 is baseline, SOF2 progressive, and
# the poster is progressive — the same set check-image-scale.py reads.
SOF = tuple(m for m in range(0xC0, 0xD0) if m not in (0xC4, 0xC8, 0xCC))

VIDEO = re.compile(r"<video\b[^>]*>", re.S)
HERO = re.compile(r'<div class="cf-hero__media"[^>]*>(.*?)</div>', re.S)
IMG = re.compile(r"<img\b[^>]*>", re.S)
ATTR = re.compile(r'(\w[\w:-]*)\s*=\s*"([^"]*)"')


def segments(data):
    """Yield (marker, payload) for every JPEG segment, entropy data aside."""
    i = 2
    while i < len(data) - 3:
        if data[i] != 0xFF:
            i += 1
            continue
        mk = data[i + 1]
        if mk in (0xD8, 0xD9) or 0xD0 <= mk <= 0xD7 or mk == 0xFF:
            i += 2
            continue
        size = struct.unpack(">H", data[i + 2:i + 4])[0]
        yield mk, data[i + 4:i + 2 + size]
        if mk == 0xDA:                      # scan — the rest is entropy coded
            return
        i += 2 + size


def jpeg_facts(path):
    """Sampling factors and quantisation table means, without a decoder."""
    data = path.read_bytes()
    if data[:2] != b"\xff\xd8":
        return None
    sampling, tables = [], {}
    for mk, payload in segments(data):
        if mk == 0xDB:                      # DQT, one or more tables
            j = 0
            while j < len(payload):
                pq, tq = payload[j] >> 4, payload[j] & 0x0F
                j += 1
                if pq:                      # 16-bit table
                    vals = struct.unpack(">64H", payload[j:j + 128])
                    j += 128
                else:
                    vals = tuple(payload[j:j + 64])
                    j += 64
                tables[tq] = sum(vals) / 64.0
        elif mk in SOF:
            n = payload[5]
            for c in range(n):
                b = payload[6 + c * 3 + 1]
                sampling.append((b >> 4, b & 0x0F))
    return sampling, tables


def posters():
    """Every (page, poster path, still src) the hero contract produces."""
    out = []
    for page in sorted(SCOPE.rglob("*.html")):
        text = page.read_text(encoding="utf-8")
        if page.name == "landing-page.html":
            hero = HERO.search(text)
            img = IMG.search(hero[1]) if hero else None
            src = dict(ATTR.findall(img[0])).get("src") if img else None
            line = text.count("\n", 0, hero.start()) + 1 if hero else 1
            out.append((page, line, src, src))
        for tag in VIDEO.finditer(text):
            attrs = dict(ATTR.findall(tag.group(0)))
            if "poster" not in attrs:
                continue                    # check-hero-video.py owns that
            line = text.count("\n", 0, tag.start()) + 1
            after = text[tag.end():tag.end() + 2000]
            still = next((dict(ATTR.findall(m.group(0))).get("src")
                          for m in IMG.finditer(after)), None)
            out.append((page, line, attrs["poster"], still))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args()

    findings, seen = [], []
    for page, line, poster, still in posters():
        rel = page.relative_to(ROOT)
        if not poster:
            findings.append((rel, line, "hero is missing its fallback <img>"))
            continue
        path = (page.parent / poster).resolve()
        if not path.is_file():
            findings.append((rel, line, "poster %s does not exist" % poster))
            continue
        if still != poster:
            findings.append((rel, line,
                             "the still <img> loads %r and the poster attribute "
                             "%r — one file or they drift apart" % (still, poster)))
        facts = jpeg_facts(path)
        if facts is None:
            if path.suffix.lower() in (".jpg", ".jpeg"):
                findings.append((rel, line, "%s is not a JPEG" % poster))
            continue                        # not a JPEG; nothing here applies
        sampling, tables = facts
        if any(f != (1, 1) for f in sampling):
            findings.append((rel, line,
                             "%s is chroma-subsampled %s — the artwork is grey "
                             "planes separated by lime and blue edges, and a "
                             "shared chroma sample is one edge in four"
                             % (poster, sampling)))
        for tq, mean in sorted(tables.items()):
            ceiling = QUANT_CEILING.get(tq)
            if ceiling is None:
                findings.append((rel, line,
                                 "%s carries an unexpected quantisation table %d; "
                                 "add its ceiling to QUANT_CEILING or re-encode"
                                 % (poster, tq)))
            elif mean > ceiling + 0.01:
                findings.append((rel, line,
                                 "%s quantisation table %d averages %.2f, above "
                                 "the %.2f this file ships at — it has been "
                                 "re-saved at a lower quality"
                                 % (poster, tq, mean, ceiling)))
        seen.append((rel, line, poster, path.stat().st_size, sampling, tables))

    if args.verbose:
        for rel, line, poster, size, sampling, tables in seen:
            print("%s:%d %s  %d bytes  sampling %s  tables %s"
                  % (rel, line, poster, size, sampling,
                     {k: round(v, 2) for k, v in sorted(tables.items())}))

    if findings:
        for rel, line, msg in findings:
            print("%s:%d: %s" % (rel, line, msg))
        print("\n%d finding%s." % (len(findings), "" if len(findings) == 1 else "s"))
        return 1
    print("hero posters: %d checked, 4:4:4 and no coarser than they ship."
          % len(seen))
    return 0


if __name__ == "__main__":
    sys.exit(main())
