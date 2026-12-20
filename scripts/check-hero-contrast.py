#!/usr/bin/env python3
"""Recompute hero text contrast from the CSS tokens and measured WebGL pixels.

To refresh the samples after an artwork or layout change, draw frames 0..479
with createNetwork on a 1920 px square canvas. Read pixels immediately after
each draw, retaining the darkest values and frame numbers. Include the JPEG
poster. Measure both languages with and without the consent banner, using
Range.getClientRects() for the text and the top edge of the kicker for its
rule. Map each point to the centred square of side max(media width, height).

Keep the lowest contrast sample per element and viewport, plus points that
become limiting under a shorter or lighter scrim. Store the raw artwork and
the page wash separately: the bottom mask fades the tinted artwork into the
wash. CI evaluates these samples with the current tokens. It requires 3:1 for
the large headline and 4.5:1 for the small text and its rule.

    python3 scripts/check-hero-contrast.py       # check, exit 1 on a failure
    python3 scripts/check-hero-contrast.py -v    # print every computed ratio
"""

import argparse
import math
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOKENS = ROOT / "design-system" / "assets" / "css" / "tokens.css"

# The root font size every rem here resolves against. base.css never changes it
# and check-viewport-zoom.py holds the pages to that.
REM = 16.0

# -- the register -----------------------------------------------------------
# ((viewport w, h), element, floor, .cf-hero__media's box, [(artwork rgb, x, y,
# frame, page wash rgb), ...]) with x / y inside the media box.

REGISTER = [
    ((320, 680), ".cf-hero__title", 3.0, (320, 433), [
        ((40, 49, 72), 220, 84, "f312", (211, 212, 215)),
        ((0, 0, 1), 144, 137, "f177", (215, 216, 219)),
        ((48, 49, 103), 289, 116, "f268", (213, 214, 217)),
    ]),
    ((320, 680), ".cf-hero__kicker", 4.5, (320, 419), [
        ((0, 0, 1), 213, 236, "f454", (220, 222, 224)),
        ((1, 2, 5), 281, 213, "f395", (219, 221, 223)),
    ]),
    ((360, 740), ".cf-hero__title", 3.0, (360, 455), [
        ((0, 0, 1), 132, 204, "f140", (217, 219, 222)),
    ]),
    ((360, 740), ".cf-hero__kicker", 4.5, (360, 455), [
        ((0, 0, 1), 240, 266, "f454", (220, 222, 225)),
        ((0, 1, 3), 317, 249, "f391", (220, 222, 224)),
    ]),
    ((375, 812), ".cf-hero__title", 3.0, (375, 527), [
        ((0, 0, 1), 132, 236, "f140", (218, 219, 222)),
    ]),
    ((375, 812), ".cf-hero__kicker", 4.5, (375, 527), [
        ((0, 0, 1), 261, 321, "f457", (222, 224, 227)),
        ((2, 4, 8), 354, 321, "f398", (222, 224, 227)),
    ]),
    ((375, 896), ".cf-hero__title", 3.0, (375, 611), [
        ((0, 0, 1), 265, 345, "f454", (222, 224, 227)),
        ((0, 0, 0), 306, 365, "f417", (222, 225, 228)),
    ]),
    ((375, 896), ".cf-hero__kicker", 4.5, (375, 611), [
        ((3, 5, 14), 353, 405, "f401", (224, 227, 230)),
    ]),
    ((390, 844), ".cf-hero__title", 3.0, (390, 559), [
        ((0, 0, 1), 266, 315, "f454", (221, 224, 226)),
    ]),
    ((390, 844), ".cf-hero__kicker", 4.5, (390, 579), [
        ((1, 1, 3), 362, 373, "f402", (224, 227, 230)),
    ]),
    ((414, 896), ".cf-hero__title", 3.0, (414, 631), [
        ((0, 0, 1), 288, 361, "f452", (223, 225, 228)),
        ((0, 0, 0), 331, 378, "f417", (223, 226, 228)),
    ]),
    ((414, 896), ".cf-hero__kicker", 4.5, (414, 631), [
        ((2, 6, 8), 358, 425, "f403", (225, 228, 231)),
    ]),
    ((568, 320), ".cf-hero__title", 3.0, (568, 398), [
        ((0, 0, 0), 275, 89, "f139", (218, 219, 222)),
    ]),
    ((568, 320), ".cf-hero__kicker", 4.5, (568, 398), [
        ((0, 0, 1), 356, 235, "f454", (237, 241, 241)),
        ((0, 2, 2), 483, 212, "f388", (233, 237, 238)),
    ]),
    ((667, 375), ".cf-hero__title", 3.0, (667, 414), [
        ((0, 0, 20), 269, 105, "f177", (218, 219, 222)),
    ]),
    ((667, 375), ".cf-hero__kicker", 4.5, (667, 414), [
        ((0, 0, 1), 421, 260, "f454", (235, 239, 239)),
        ((2, 3, 12), 598, 273, "f387", (237, 241, 241)),
    ]),
    ((768, 800), ".cf-hero__title", 3.0, (768, 615), [
        ((0, 0, 1), 481, 356, "f453", (223, 226, 229)),
    ]),
    ((768, 800), ".cf-hero__kicker", 4.5, (768, 615), [
        ((25, 28, 37), 687, 459, "f389", (230, 233, 235)),
    ]),
    ((768, 1024), ".cf-hero__title", 3.0, (768, 839), [
        ((0, 1, 8), 495, 528, "f455", (226, 230, 232)),
    ]),
    ((768, 1024), ".cf-hero__kicker", 4.5, (768, 839), [
        ((1, 3, 4), 672, 683, "f224", (234, 238, 239)),
        ((1, 2, 11), 695, 683, "f191", (234, 238, 239)),
    ]),
    ((844, 390), ".cf-hero__title", 3.0, (844, 437), [
        ((2, 4, 36), 311, 104, "f177", (217, 218, 221)),
        ((0, 0, 0), 334, 175, "f134", (224, 227, 230)),
    ]),
    ((844, 390), ".cf-hero__kicker", 4.5, (844, 437), [
        ((0, 0, 1), 531, 282, "f453", (236, 240, 240)),
        ((1, 2, 6), 736, 291, "f391", (238, 242, 242)),
    ]),
    ((900, 800), ".cf-hero__title", 3.0, (900, 615), [
        ((0, 0, 1), 564, 365, "f453", (224, 227, 230)),
        ((0, 0, 0), 628, 397, "f439", (226, 229, 232)),
    ]),
    ((900, 800), ".cf-hero__kicker", 4.5, (900, 615), [
        ((3, 3, 7), 712, 443, "f402", (229, 232, 234)),
        ((5, 6, 16), 806, 443, "f393", (229, 232, 234)),
    ]),
    ((901, 800), ".cf-hero__title", 3.0, (901, 644), [
        ((4, 6, 22), 677, 478, "f401", (230, 234, 235)),
    ]),
    ((901, 800), ".cf-hero__kicker", 4.5, (901, 644), [
        ((13, 6, 47), 215, 565, "f467", (236, 240, 240)),
    ]),
    ((1024, 600), ".cf-hero__title", 3.0, (1024, 552), [
        ((0, 0, 0), 680, 360, "f417", (230, 234, 236)),
    ]),
    ((1024, 600), ".cf-hero__kicker", 4.5, (1024, 444), [
        ((1, 4, 25), 625, 347, "f453", (230, 233, 235)),
    ]),
    ((1024, 768), ".cf-hero__title", 3.0, (1024, 612), [
        ((0, 0, 0), 679, 419, "f444", (228, 232, 234)),
    ]),
    ((1024, 768), ".cf-hero__kicker", 4.5, (1024, 707), [
        ((35, 29, 79), 205, 610, "f466", (239, 243, 243)),
    ]),
    ((1280, 800), ".cf-hero__title", 3.0, (1280, 644), [
        ((38, 46, 82), 697, 451, "f452", (229, 233, 234)),
    ]),
    ((1280, 800), ".cf-hero__kicker", 4.5, (1280, 644), [
        ((26, 26, 58), 443, 547, "f461", (235, 239, 239)),
    ]),
    ((1440, 900), ".cf-hero__title", 3.0, (1440, 744), [
        ((87, 83, 140), 433, 515, "f173", (230, 233, 235)),
    ]),
    ((1440, 900), ".cf-hero__kicker", 4.5, (1440, 744), [
        ((95, 101, 152), 943, 663, "f421", (237, 241, 241)),
        ((86, 91, 142), 850, 663, "f420", (237, 241, 241)),
        ((94, 100, 152), 945, 663, "f419", (237, 241, 241)),
    ]),
    ((1920, 1080), ".cf-hero__title", 3.0, (1920, 896), [
        ((110, 111, 166), 606, 654, "f174", (231, 234, 236)),
    ]),
    ((1920, 1080), ".cf-hero__kicker", 4.5, (1920, 896), [
        ((66, 69, 120), 606, 815, "f470", (238, 242, 242)),
        ((89, 94, 146), 1114, 815, "f413", (238, 242, 242)),
        ((69, 72, 125), 994, 815, "f398", (238, 242, 242)),
    ]),
    ((2560, 1440), ".cf-hero__title", 3.0, (2560, 896), [
        ((92, 90, 145), 843, 667, "f173", (224, 228, 230)),
    ]),
    ((2560, 1440), ".cf-hero__kicker", 4.5, (2560, 896), [
        ((16, 23, 50), 1499, 815, "f457", (229, 233, 235)),
        ((15, 22, 49), 1503, 815, "f456", (229, 233, 235)),
    ]),
]


# -- reading the tokens -----------------------------------------------------

def decl(name, css, scope=None):
    """One custom property's value: brace-balanced, comments stripped."""
    hay = css
    if scope is not None:
        m = re.search(r"@media\s*\(\s*max-width\s*:\s*" + re.escape(scope)
                      + r"\s*\)\s*\{(.*?)\n\}", css, re.S)
        if not m:
            return None
        hay = m.group(1)
    m = re.search(r"^\s*%s\s*:" % re.escape(name), hay, re.M)
    if not m:
        return None
    i, depth, out = m.end(), 0, []
    while i < len(hay):
        ch = hay[i]
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        elif ch == ";" and depth == 0:
            break
        out.append(ch)
        i += 1
    return re.sub(r"/\*.*?\*/", " ", "".join(out), flags=re.S).strip()


def clamp_px(expr, vw):
    """clamp(<rem>, <vw>, <rem>) -- the one shape --gutter uses.

    The floor may be capped -- min(<rem>, <vw>) -- so a rem floor cannot
    outgrow the viewport it is subtracted from at a large text size. The cap
    is evaluated here rather than assumed inert, because this function is
    called per viewport and a floor that varies with the width is exactly the
    kind of thing a check should compute rather than round off.
    """
    m = re.fullmatch(
        r"clamp\(\s*(?:min\(\s*([\d.]+)rem\s*,\s*([\d.]+)vw\s*\)|([\d.]+)rem)"
        r"\s*,\s*([\d.]+)vw\s*,\s*([\d.]+)rem\s*\)",
        expr.strip())
    if not m:
        raise ValueError(
            "--gutter is no longer clamp(<rem>, <vw>, <rem>) or "
            "clamp(min(<rem>, <vw>), <vw>, <rem>): %r" % expr)
    if m.group(1) is not None:
        lo = min(float(m.group(1)) * REM, float(m.group(2)) / 100.0 * vw)
    else:
        lo = float(m.group(3)) * REM
    mid = float(m.group(4)) / 100.0 * vw
    hi = float(m.group(5)) * REM
    return min(max(lo, mid), hi)


class Scrim(object):
    """--hero-scrim, --scrim-reach, --scrim-depth and --hero-dissolve, resolved."""

    def __init__(self, css):
        self.css = css
        angle = decl("--angle-a", css)
        m = re.fullmatch(r"([\d.]+)deg", (angle or "").strip())
        if not m:
            raise ValueError("--angle-a is not a plain <deg>: %r" % angle)
        self.angle = math.radians(float(m.group(1)))
        self.sin, self.cos = math.sin(self.angle), math.cos(self.angle)

        self.colour = self._colour()
        self.wide, self.narrow, self.threshold = self._depths()
        self.reach_raw = decl("--scrim-reach", css)
        if self.reach_raw is None:
            raise ValueError("--scrim-reach is gone")
        self.gutter_raw = decl("--gutter", css)
        cmax = decl("--container-max", css)
        m = re.fullmatch(r"([\d.]+)rem", (cmax or "").strip())
        if not m:
            raise ValueError("--container-max is not a plain <rem>: %r" % cmax)
        self.container_max = float(m.group(1)) * REM
        self.dissolve = self._dissolve()

    def _colour(self):
        """The scrim's tint, and the assertion that BOTH plateau stops are the
        token and not a literal.

        Worth asserting rather than assuming: with only one of them named, the
        narrow override lifts one end of the plateau and leaves the other, so
        what ships is a ramp from 0.42 to 0.5 while this file goes on modelling
        a flat run -- and reports the flat number. A check that reads half of
        what it checks proves nothing about the other half.
        """
        grad = decl("--hero-scrim", self.css)
        if grad is None:
            raise ValueError("--hero-scrim is gone")
        # the alpha may itself be a var(), so it is matched as "anything that is
        # not a paren, or a whole var(...)" rather than [^)]+, which would stop
        # inside var(--scrim-depth) and compare a truncated string forever after
        stops = re.findall(r"rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,"
                           r"\s*((?:var\([^()]*\)|[^()])+)\)", grad)
        if len(stops) != 3:
            raise ValueError("--hero-scrim has %d rgba() stops, not the 3 this "
                             "register's arithmetic describes" % len(stops))
        alphas = [s[3].strip() for s in stops]
        if alphas[:2] != ["var(--scrim-depth)", "var(--scrim-depth)"]:
            raise ValueError("--hero-scrim's plateau stops are %r, not both "
                             "var(--scrim-depth). A literal at either end turns "
                             "the plateau into a ramp the moment the narrow "
                             "override moves the other, and nothing here would "
                             "notice." % (alphas[:2],))
        if float(alphas[2]) != 0.0:
            raise ValueError("--hero-scrim's last stop is alpha %s, not 0. The "
                             "scrim has to be OUT at twice the reach."
                             % alphas[2])
        tints = {s[:3] for s in stops}
        if len(tints) != 1:
            raise ValueError("--hero-scrim mixes %d tints; it is CF-Grau and "
                             "nothing else" % len(tints))
        if "var(--scrim-reach)" not in grad:
            raise ValueError("--hero-scrim no longer takes its stop positions "
                             "from --scrim-reach, so recomputing the reach here "
                             "would prove nothing about what ships")
        return tuple(int(v) for v in stops[0][:3])

    def _depths(self):
        wide = decl("--scrim-depth", self.css)
        if wide is None:
            raise ValueError("--scrim-depth is gone; --hero-scrim's weight is "
                             "no longer a token this file can read")
        m = re.search(r"@media\s*\(\s*max-width\s*:\s*([\d.]+)rem\s*\)\s*\{"
                      r"[^{]*\{[^}]*--scrim-depth\s*:\s*([\d.]+)", self.css, re.S)
        if not m:
            raise ValueError("missing narrow-screen --scrim-depth")
        scope = m.group(1) + "rem"
        self.narrow_reach = self._percentage("--scrim-reach", scope)
        self.rise = self._percentage("--scrim-rise", scope)
        return float(wide), float(m.group(2)), float(m.group(1)) * REM

    def _percentage(self, name, scope):
        value = decl(name, self.css, scope)
        if not value or not re.fullmatch(r"[\d.]+%", value) or float(value[:-1]) <= 0:
            raise ValueError(f"expected a positive percentage for {name} at {scope}")
        return float(value[:-1]) / 100

    def _dissolve(self):
        """--hero-dissolve as (fraction of the hero's height, mask alpha).

        The mask is on .cf-hero__media, so it takes the ::after scrim away at
        the same rate it takes the artwork away -- which the token's own note
        says is the point of putting the scrim inside the media box.
        """
        grad = decl("--hero-dissolve", self.css)
        start = decl("--dissolve-start", self.css)
        if grad is None or start is None:
            raise ValueError("--hero-dissolve or --dissolve-start is gone")
        stops = [(0.0, 1.0), (float(start.rstrip("% ")) / 100.0, 1.0)]
        for a, pct in re.findall(r"rgba\(0,\s*0,\s*0,\s*([\d.]+)\)\s*([\d.]+)%",
                                 grad):
            stops.append((float(pct) / 100.0, float(a)))
        stops.append((1.0, 0.0))
        return sorted(stops)

    def depth(self, vw):
        return self.narrow if vw <= self.threshold else self.wide

    def reach(self, vw, w, h):
        """--scrim-reach in pixels for a W x H media box at viewport width vw.

        A percentage stop is a percentage of the GRADIENT LINE, whose length is
        |W sin A| + |H cos A| -- the fact --scrim-reach is written as a min()
        for. The second term is the content column's displacement past
        --container-max, projected onto the axis; see check-hero-scrim.py,
        which is what holds that term's SHAPE. This only evaluates it.
        """
        line = abs(w * self.sin) + abs(h * self.cos)
        if vw <= self.threshold:
            return self.narrow_reach * line, line
        m = re.search(r"min\(\s*([\d.]+)rem\s*,\s*([\d.]+)%\s*\)", self.reach_raw)
        if not m:
            raise ValueError("--scrim-reach no longer opens with min(<rem>, <%>): "
                             "%r" % self.reach_raw)
        out = min(float(m.group(1)) * REM, float(m.group(2)) / 100.0 * line)
        shift = re.search(r"([\d.]+)\s*\*\s*max\(\s*0px\s*,\s*\(\s*100vw", self.reach_raw)
        if shift:
            out += float(shift.group(1)) * max(
                0.0, (vw - self.container_max) / 2.0 - clamp_px(self.gutter_raw, vw))
        return out, line

    def mask(self, fy):
        prev = self.dissolve[0]
        for stop, a in self.dissolve[1:]:
            if fy <= stop:
                if stop == prev[0]:
                    return a
                return prev[1] + (fy - prev[0]) / (stop - prev[0]) * (a - prev[1])
            prev = (stop, a)
        return 0.0

    def alpha(self, t, reach, vw, fy):
        rise = min(1, fy / self.rise) if vw <= self.threshold else 1
        return self.depth(vw) * rise * max(0, min(1, 2 - t / reach))


# -- the arithmetic ---------------------------------------------------------

def over(scrim, alpha, art, mask, wash):
    """Mask the whole media layer, including its scrim, over the page wash."""
    return tuple(round((s * alpha + a * (1 - alpha)) * mask + w * (1 - mask))
                 for s, a, w in zip(scrim, art, wash))


def luminance(c):
    def channel(v):
        v = v / 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (0.2126 * channel(c[0]) + 0.7152 * channel(c[1])
            + 0.0722 * channel(c[2]))


def ratio(a, b):
    la, lb = luminance(a), luminance(b)
    hi, lo = (la, lb) if la > lb else (lb, la)
    return (hi + 0.05) / (lo + 0.05)


BLACK = (0, 0, 0)


def audit(scrim, verbose):
    findings, table = [], []
    for (vw, vh), sel, floor, (mw, mh), points in REGISTER:
        depth = scrim.depth(vw)
        reach, line = scrim.reach(vw, mw, mh)
        worst = None
        for art, x, y, frame, wash in points:
            t = x * scrim.sin + (mh - y) * scrim.cos
            a = scrim.alpha(t, reach, vw, y / mh)
            bg = over(scrim.colour, a, art, scrim.mask(y / mh), wash)
            r = ratio(bg, BLACK)
            if worst is None or r < worst[0]:
                worst = (r, bg, art, frame, a)
        table.append((vw, vh, sel, floor, depth, reach, line, worst))
        if worst[0] < floor:
            findings.append(
                "%s at %dx%d renders %.2f:1 against a floor of %.1f:1. The "
                "sample is rgb%s (%s), with scrim opacity %.2f and a final "
                "background of rgb%s."
                % (sel, vw, vh, worst[0], floor, worst[2], worst[3], worst[4],
                   worst[1]))
    if verbose:
        print("  --scrim-depth %.2f, and %.2f at or below %.5grem; scrim rgb%s "
              "at %.5gdeg" % (scrim.wide, scrim.narrow, scrim.threshold / REM,
                              scrim.colour, math.degrees(scrim.angle)))
        for vw, vh, sel, floor, depth, reach, line, w in table:
            print("  %4dx%-4d %-18s %6.2f:1  (floor %.1f, depth %.2f, reach %.0f "
                  "of a %.0f px line, rgb%s -> rgb%s on %s at a=%.3f)"
                  % (vw, vh, sel, w[0], floor, depth, reach, line, w[2], w[1],
                     w[3], w[4]))
        print()
    return findings


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("-v", "--verbose", action="store_true",
                    help="print every computed ratio, not only the failures")
    args = ap.parse_args()

    rel = TOKENS.relative_to(ROOT)
    try:
        findings = audit(Scrim(TOKENS.read_text(encoding="utf-8")), args.verbose)
    except ValueError as exc:
        print("%s  %s" % (rel, exc), file=sys.stderr)
        return 1

    if findings:
        for why in findings:
            print(why, file=sys.stderr)
        print("\n%d hero contrast finding%s."
              % (len(findings), "" if len(findings) == 1 else "s"),
              file=sys.stderr)
        return 1

    pts = sum(len(p) for _, _, _, _, p in REGISTER)
    print("hero contrast: %d element/frame pairs over %d measured backdrop "
          "pixels, recomputed from tokens.css, and every floor holds."
          % (len(REGISTER), pts))
    return 0


if __name__ == "__main__":
    sys.exit(main())
