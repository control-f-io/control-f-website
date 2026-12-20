#!/usr/bin/env python3
"""Check the hero's motion gate and still image, including any video sources.

The landing page draws its animation on a canvas. Its data-src is inert until
cf-hero.js sees a visible hero with motion enabled. check-runtime.py checks
the requests and the rendered still; this check also runs without a browser.
Any <video> added to the site must still gate each <source> before selection.
"""

import argparse
import gzip
import pathlib
import re
import sys
import zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
TREE = ROOT / "design-system"
COMPONENTS = TREE / "assets" / "css" / "components.css"

GATE = "prefers-reduced-motion"
UNGATED = "no-preference"

# Skip documentation examples and comments.
MASK = re.compile(
    r"<!--.*?-->|<pre\b.*?</pre>|<code\b.*?</code>|<textarea\b.*?</textarea>",
    re.S | re.I,
)
VIDEO = re.compile(r"<video\b[^>]*>.*?</video>|<video\b[^>]*/?>", re.S | re.I)
OPEN = re.compile(r"<video\b[^>]*>", re.I)
SOURCE = re.compile(r"<source\b[^>]*>", re.I)
CANVAS = re.compile(r"<canvas\b[^>]*>", re.I)
ATTR = re.compile(r"""\b([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))""")


def blank(m):
    """Replace a masked region with spaces, keeping newlines for line numbers."""
    return re.sub(r"[^\n]", " ", m.group(0))


def attrs(tag):
    out = {}
    for name, dq, sq, bare in ATTR.findall(tag):
        out[name.lower()] = dq or sq or bare or ""
    # Valueless attributes (autoplay, muted, loop) never carry a value.
    for word in re.findall(r"(?<![\w-])([a-z-]+)(?![\w-]*\s*=)", tag[7:]):
        out.setdefault(word, "")
    return out


def weight(page, src):
    """Bytes of a source file, resolved the way the browser would."""
    if not src or "://" in src:
        return None
    target = (page.parent / src).resolve()
    try:
        return target.stat().st_size
    except OSError:
        return None


def valid_scene(path):
    """The renderer expects seven lighting records followed by faces and routes."""
    try:
        data = gzip.decompress(path.read_bytes())
    except (OSError, EOFError, zlib.error):
        return False
    offset = 0
    for _ in range(9):
        length = int.from_bytes(data[offset:offset + 4], "little")
        if not length:
            return False
        offset += 4 + length
    return offset == len(data)


def audit_markup():
    findings, seen = [], []
    for path in sorted(TREE.rglob("*.html")):
        rel = path.relative_to(ROOT)
        text = MASK.sub(blank, path.read_text(encoding="utf-8"))
        if path.name == "landing-page.html":
            hero = re.search(r'<div class="cf-hero__media"[^>]*>(.*?)</div>', text, re.S)
            canvas = CANVAS.search(hero[1]) if hero else None
            src = attrs(canvas[0]).get("data-src") if canvas else None
            line = text.count("\n", 0, hero.start()) + 1 if hero else 1
            size = weight(path, src)
            if not size or not src.endswith("/network-procedural.bin"):
                findings.append((rel, line, "expected a local network scene on the hero canvas's data-src"))
            elif not valid_scene(path.parent / src):
                findings.append((rel, line, "invalid compressed network scene"))
            else:
                seen.append((rel, line, src, size))
            if not re.search(r'<script\b[^>]* src="[^"]*/cf-hero.js"', text):
                findings.append((rel, line, "missing the hero's motion controller"))
            if re.search(r'\s(?:src|href)="[^"]*/network-procedural\.', text):
                findings.append((rel, line, "the renderer and scene must load only after the motion check"))
            if not re.search(r'<button\b[^>]* class="cf-hero__still"', text):
                findings.append((rel, line, "missing the hero's pause button"))
        for m in VIDEO.finditer(text):
            block = m.group(0)
            line = text.count("\n", 0, m.start()) + 1
            opening = OPEN.search(block)
            a = attrs(opening.group(0)) if opening else {}

            if "src" in a:
                findings.append((rel, line, "<video src=\"%s\"> — a src attribute is "
                                 "selected before any <source> and no media query can "
                                 "stand in front of it; move it to a gated <source>"
                                 % a["src"][:52]))
            if not a.get("poster"):
                findings.append((rel, line, "<video> with no poster — the reader the "
                                 "gate excludes is shown nothing while the CSS decides"))

            sources = SOURCE.findall(block)
            if not sources and "src" not in a:
                findings.append((rel, line, "<video> with no <source> and no src — "
                                            "nothing will ever play"))
            for tag in sources:
                sa = attrs(tag)
                media = sa.get("media", "")
                if GATE not in media or UNGATED not in media:
                    findings.append((rel, line, "<source src=\"%s\"> media=%s — every "
                                     "candidate must be gated on (%s: %s) or the file "
                                     "is fetched for a reader who is shown the still"
                                     % (sa.get("src", "")[:44],
                                        ("\"%s\"" % media) if media else "(absent)",
                                        GATE, UNGATED)))
                else:
                    seen.append((rel, line, sa.get("src", ""), weight(path, sa.get("src", ""))))
    return findings, seen


def audit_css():
    """The poster stays in place. Only the canvas and its button withdraw."""
    findings = []
    if not COMPONENTS.exists():
        return [(pathlib.Path("design-system/assets/css/components.css"), 0,
                 "stylesheet is missing")]
    text = re.sub(r"/\*.*?\*/", blank, COMPONENTS.read_text(encoding="utf-8"), flags=re.S)
    rel = COMPONENTS.relative_to(ROOT)

    required = {".cf-hero__media canvas", ".cf-hero__still"}
    missing = {query: required.copy() for query in ("print", "(scripting: none)",
                                                    "(prefers-reduced-motion: reduce)")}
    for m in re.finditer(r"@media\s+([^{]+)\{", text, re.I):
        queries = {q.strip() for q in m[1].split(",")} & missing.keys()
        if not queries:
            continue
        depth, i = 1, m.end()
        while i < len(text) and depth:
            depth += (text[i] == "{") - (text[i] == "}")
            i += 1
        body = text[m.end():i]
        line = text.count("\n", 0, m.start()) + 1
        for selectors in re.findall(r"([^{}]+)\{[^{}]*display\s*:\s*none\b", body):
            hidden = {s.strip() for s in selectors.split(",")}
            if ".cf-hero__media img" in hidden:
                findings.append((rel, line, "the fallback must stay visible"))
            for query in queries:
                missing[query] -= hidden
    for query, selectors in missing.items():
        for selector in sorted(selectors):
            findings.append((rel, 0, f"{query} must hide {selector}"))
    return findings


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("-v", "--verbose", action="store_true",
                    help="print every gated source and the bytes it withholds")
    args = ap.parse_args()

    findings, seen = audit_markup()
    findings += audit_css()

    if args.verbose:
        for rel, line, src, size in seen:
            print("  %-44s %5d  %-46s %s"
                  % (str(rel)[-44:], line, src[-46:],
                     ("%d bytes" % size) if size is not None else "(unresolved)"))
        print()

    if findings:
        for rel, line, why in findings:
            print("%s:%d\n    %s" % (rel, line, why), file=sys.stderr)
        print("\n%d finding%s in the hero motion and fallback checks."
              % (len(findings), "" if len(findings) == 1 else "s"), file=sys.stderr)
        return 1

    total = sum(s for *_, s in seen if s)
    print("hero animation: %d gated source%s, %d bytes across all pages, "
          "still image available under reduced motion."
          % (len(seen), "" if len(seen) == 1 else "s", total))
    return 0


if __name__ == "__main__":
    sys.exit(main())
