#!/usr/bin/env python3
"""Split the Blender WebGL overview into one lazy scene and poster per tab."""

import argparse
import base64
import gzip
import json
import math
import re
import struct
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[2] / "design-system/assets/animation/expertise"
FIELDS = ("maschinenbau", "grossanlagen", "erneuerbare-energien", "flotten")

# Part numbers are the one-based mesh order in the Blender export. Only
# the blades and their hub rotate. Keep the two rotors on their local shafts.
#                        first, last, hub, triangles per blade, axis, turns per loop
ROTORS = {
    "maschinenbau": (74, 81, 82, 60, [0, -1, 0], 8),  # 01.4b / Compressor rotor
    "erneuerbare-energien": (125, 127, 133, 108, [1, 0, 0], 3),  # 03.1a / Rotor
}


def rotor(slug, mesh):
    first, last, hub, triangles, axis, turns = ROTORS[slug]
    blades, centre = [], []
    for x, y, z, code, _, _ in struct.iter_unpack("<hhhHhh", mesh):
        part = code >> 4
        if first <= part <= last:
            blades.append((x, y, z))
        elif part == hub:
            centre.append((x, y, z))
    if len(blades) != 3 * triangles * (last - first + 1) or not centre:
        raise ValueError(f"{slug}: check the rotor part numbers against the Blender scene")
    # The cone and spinner are symmetric about the shaft. Its centre also
    # bounds the swept volume for partial redraws, at any camera angle.
    pivot = [(min(a) + max(a)) / 2 for a in zip(*centre)]
    radius = max(math.dist(pivot, v) for v in blades + centre)
    return dict(parts=[first, last, hub], axis=axis, turns=turns,
                pivot=[x / 32767 for x in pivot], radius=radius / 32767)


def extract(source):
    html = source.read_text(encoding="utf-8")
    scene, _ = json.JSONDecoder().raw_decode(html.split("const scene = ", 1)[1])
    models = scene.pop("models")
    posters = re.findall(r'src="data:image/webp;base64,([^"]+)"', html)
    if tuple(model["slug"] for model in models) != FIELDS or len(posters) != len(models):
        raise ValueError("Expected the four Expertise models and their four WebP posters")

    assets = {}
    for model, poster in zip(models, posters):
        slug = model["slug"]
        # Six shorts per vertex, three signal bytes per frame, 19 RGBA layers.
        size = 36 * model["triangles"] + 3 * scene["frames"] + 19 * 4 * scene["size"] ** 2
        decoded = gzip.decompress(base64.b64decode(model["data"], validate=True))
        if len(decoded) != size:
            raise ValueError(f"{slug}: incompatible mesh or reflection data")
        if slug in ROTORS:
            model["rotor"] = rotor(slug, decoded[:36 * model["triangles"]])
        # Keep the original compressed payload. Classic scripts also load from
        # file: in browsers that prohibit fetch() of a neighbouring binary.
        payload = json.dumps({**scene, "model": model}, separators=(",", ":"))
        assets[f"{slug}.js"] = (
            "// Expertise WebGL export. See scripts/expertise-objects/import-webgl.py.\n"
            f"document.currentScript.scene = {payload};\n"
        ).encode()
        assets[f"{slug}.webp"] = base64.b64decode(poster, validate=True)
    return assets


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("overview", type=Path, help="Expertise web/index.html")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    files = extract(args.overview)
    for name, data in files.items():
        path = ASSETS / name
        if args.check:
            if not path.exists() or path.read_bytes() != data:
                raise SystemExit(f"Out of date: {path}")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    print(f"Expertise: {len(FIELDS)} WebGL scenes and posters {'verified' if args.check else 'imported'}")
