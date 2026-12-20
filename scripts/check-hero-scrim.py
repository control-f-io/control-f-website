#!/usr/bin/env python3
"""The hero scrim's plateau follows the content column.

The canvas and poster share a full-width reading scrim. As the content column
reaches --container-max and centres, the type moves right by half of each
additional viewport pixel. The scrim follows it along the gradient axis.
check-hero-contrast.py uses the measured pixels from the WebGL loop to test
the resulting contrast, including the mobile crop and bottom dissolve.

WHAT IS CHECKED, all of it read out of tokens.css rather than restated here:

  the weight       --hero-scrim's three stops are alpha, alpha at
                   --scrim-reach, 0 at twice it, one tint throughout, and
                   alpha stays at or above the measured minimum.
  the tint         and that one tint is --wash-stops' opening colour. The
                   scrim is the page's own surface continued up under the
                   type, so it is not a grey picked to sit over artwork —
                   it is whatever the wash already is at that height. Read
                   out of --wash-stops, never restated here.
  the term         --scrim-reach carries the column's displacement,
                   max(0px, (100vw - --container-max) / 2 - --gutter).
  the projection   its coefficient equals sin(--angle-a). Not 0.8944 as a
                   literal: sin is recomputed from the angle token, so
                   re-aiming the scrim and forgetting to re-derive the
                   coefficient is a finding rather than a silent 6 % error.
  the crossover    evaluated at a register of widths, the reach adds nothing
                   at or below the 1440 frame — the composition at 1280 and
                   1440 is the one the hero was drawn on and may not shift —
                   and exactly sin(A) x the column's own displacement above
                   it. The term has to be spelled with var(--container-max)
                   and var(--gutter) and not with the lengths they hold
                   today, which is what the shape above enforces: a reach
                   that copies 80rem out of the layout block goes stale the
                   day the layout block moves, and moves the scrim off the
                   column with nothing in the diff that says so.

stdlib only, no build step, no dependency. Same python3 that serves the pages.

    python3 scripts/check-hero-scrim.py       # check, exit 1 on drift
    python3 scripts/check-hero-scrim.py -v    # print the reach at every width
"""

import argparse
import math
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOKENS = ROOT / "design-system" / "assets" / "css" / "tokens.css"

# Minimum plateau opacity. check-hero-contrast.py tests the actual pixels,
# including the narrow-screen override and the vertical mask.
MEASURED_AT_ALPHA = 0.46

# Viewports the reach is evaluated at. The three below the crossover prove the
# term contributes nothing there; the three above it are where it does the work
# and where the two failures were measured. Heights are irrelevant to the reach
# — it is a horizontal displacement projected onto the axis — so only widths.
REGISTER = [375, 768, 1280, 1440, 1920, 2560]

REM = 16.0


def decl(name, css):
    """The value of one custom property on :root, brace-balanced, comments out."""
    m = re.search(r"^\s*%s\s*:" % re.escape(name), css, re.M)
    if not m:
        return None
    i = m.end()
    depth, out = 0, []
    while i < len(css):
        ch = css[i]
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
    """Evaluate the one clamp() shape the gutter uses: clamp(<rem>, <vw>, <rem>).

    The floor may carry a cap -- min(<rem>, <vw>) -- so a rem floor cannot
    outgrow the viewport it is subtracted from at a large text size. It is
    evaluated at the width asked for rather than assumed inert.
    """
    m = re.fullmatch(
        r"clamp\(\s*(?:min\(\s*([\d.]+)rem\s*,\s*([\d.]+)vw\s*\)|([\d.]+)rem)"
        r"\s*,\s*([\d.]+)vw\s*,\s*([\d.]+)rem\s*\)",
        expr.strip())
    if not m:
        return None
    lo = (min(float(m.group(1)) * REM, float(m.group(2)) / 100.0 * vw)
          if m.group(1) is not None else float(m.group(3)) * REM)
    mid, hi = float(m.group(4)) / 100.0 * vw, float(m.group(5)) * REM
    return min(max(lo, mid), hi)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args()

    css = TOKENS.read_text()
    rel = TOKENS.relative_to(ROOT)
    findings = []

    angle_raw = decl("--angle-a", css)
    cmax_raw = decl("--container-max", css)
    gutter_raw = decl("--gutter", css)
    reach_raw = decl("--scrim-reach", css)
    scrim_raw = decl("--hero-scrim", css)

    for name, raw in (("--angle-a", angle_raw), ("--container-max", cmax_raw),
                      ("--gutter", gutter_raw), ("--scrim-reach", reach_raw),
                      ("--hero-scrim", scrim_raw)):
        if raw is None:
            print("%s: %s is gone. The hero scrim cannot be checked without it."
                  % (rel, name), file=sys.stderr)
            return 1

    angle_deg = float(re.fullmatch(r"([\d.]+)deg", angle_raw.strip()).group(1))
    cmax_px = float(re.fullmatch(r"([\d.]+)rem", cmax_raw.strip()).group(1)) * REM
    sin_a = math.sin(math.radians(angle_deg))

    # Where the container stops growing and starts centring: the width at which
    # (W - --container-max) / 2 and --gutter's own vw arm meet. --column-inset's
    # note calls this crossover exact rather than approximate, so it is solved
    # rather than quoted — 1438.2 with today's tokens.
    # The RAMP arm, anchored to the ceiling so a cap on the floor -- which is
    # also a vw figure now -- cannot be read as the ramp.
    vw_arm = re.search(r",\s*([\d.]+)vw\s*,\s*[\d.]+rem\s*\)\s*$", gutter_raw.strip())
    crossover_px = (cmax_px / 2.0) / (0.5 - float(vw_arm.group(1)) / 100.0) if vw_arm else 0.0

    # ---- the weight -------------------------------------------------------
    # The plateau's alpha is --scrim-depth now and not a literal typed twice —
    # check-hero-contrast.py deepens it at or below 56.25rem, where cover puts
    # the square artwork's dark band under the 11 px kicker. So the stops are
    # resolved through the token before the weight is judged, and the weight is
    # judged at EVERY value the token takes: a floor that only held at the wide
    # value would leave the narrow one free to drop under the measurements.
    depths = [float(v) for v in re.findall(r"--scrim-depth\s*:\s*([\d.]+)", css)]
    if not depths:
        findings.append("--scrim-depth is gone. --hero-scrim's plateau reads its "
                        "alpha from that token, and without it the weight below "
                        "cannot be resolved at all.")
    def resolve(a):
        return depths if a.strip() == "var(--scrim-depth)" else [float(a)]
    stops = re.findall(r"rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,"
                       r"\s*((?:var\([^()]*\)|[^()])+)\)", scrim_raw)
    if len(stops) != 3:
        findings.append("--hero-scrim has %d colour stops, not the 3 this check and the "
                        "note above it describe (full, full at the reach, out at twice it)."
                        % len(stops))
    else:
        # ONE TINT, AND IT IS THE PAGE'S OWN. Counting tints was half the rule
        # and it let the other half rot. The note in tokens.css gives both in
        # one breath — "CF-Grau and nothing else. The page's own surface,
        # bleeding up into the artwork exactly where the type sits" — and the
        # first sentence is the one this used to check. A single tint is what
        # stops the scrim reading as a plate laid on top, which is the failure
        # mode the note names; it says nothing about WHICH tint, and the scrim
        # spent the interval after --wash-stops became iridescent painting
        # rgb(207, 207, 207), a grey the page no longer had anywhere.
        #
        # So the tint is derived from --wash-stops' FIRST colour rather than
        # from a literal here. The hero sits at the top of the page and the
        # scrim is that surface continued upward, so the wash's opening stop is
        # what it owes — and when the page's grey moves again, this fails
        # instead of quietly falling out of step a second time.
        wash_head = re.search(r"--wash-stops\s*:\s*#([0-9A-Fa-f]{6})", css)
        expected = (tuple(int(wash_head.group(1)[i:i + 2], 16) for i in (0, 2, 4))
                    if wash_head else None)
        tints = {s[:3] for s in stops}
        if len(tints) != 1:
            findings.append("--hero-scrim mixes %d tints. The scrim is CF-Grau and nothing "
                            "else — the note in tokens.css is explicit that white would "
                            "frost it and black would bruise it." % len(tints))
        elif expected is None:
            findings.append("--wash-stops no longer opens on a hex literal, so the tint "
                            "--hero-scrim owes cannot be derived. The scrim is the page's "
                            "own surface continued upward; it has to read that colour from "
                            "somewhere rather than restate it.")
        else:
            got = tuple(int(c) for c in tints.pop())
            if got != expected:
                findings.append(
                    "--hero-scrim is rgb%s but the page's own surface at the hero's height "
                    "is rgb%s — --wash-stops' opening stop. The scrim is that surface "
                    "bleeding up into the artwork, so it is not a grey chosen to sit over "
                    "the picture; it is whatever the wash already is where the type sits."
                    % (got, expected))
        try:
            resolved = [resolve(s[3]) for s in stops]
        except ValueError:
            resolved = None
        if resolved is None or not depths:
            alphas = None
        else:
            # every combination the media queries can produce; today two
            alphas = [min(resolved[0]), min(resolved[1]), max(resolved[2])]
        if alphas is None:
            findings.append("--hero-scrim's stops no longer resolve to numbers: %r"
                            % [s[3] for s in stops])
        elif alphas[2] != 0.0:
            findings.append("--hero-scrim's last stop is alpha %.3f, not 0. The scrim has to "
                            "be OUT at twice the reach, or it greys the artwork's best "
                            "corner for no reader." % alphas[2])
        if alphas is not None and sorted(resolve(stops[0][3])) != sorted(resolve(stops[1][3])):
            findings.append("--hero-scrim's first two stops are %.3f and %.3f. They are the "
                            "plateau and have to be equal — a ramp starting at the corner "
                            "is not the material this token describes."
                            % (min(resolve(stops[0][3])), min(resolve(stops[1][3]))))
        if alphas is not None and min(resolve(stops[0][3])) < MEASURED_AT_ALPHA - 1e-9:
            findings.append("--hero-scrim is at alpha %.3f, below the measured minimum %.2f. "
                            "Recheck the 480 WebGL frames and poster before lowering it."
                            % (min(resolve(stops[0][3])), MEASURED_AT_ALPHA))

    # ---- the term and its projection --------------------------------------
    shift = re.search(
        r"max\(\s*0px\s*,\s*\(\s*100vw\s*-\s*var\(\s*--container-max\s*\)\s*\)\s*/\s*2"
        r"\s*-\s*var\(\s*--gutter\s*\)\s*\)", reach_raw)
    if not shift:
        findings.append(
            "--scrim-reach no longer carries the column's displacement. Above a viewport of "
            "%.1f the container has hit --container-max and centres, so the text column "
            "slides right by half of every further pixel while a constant reach stays put — "
            "and the headline's far corner projects past twice the plateau, where the scrim "
            "is zero. Measured at 2560 with a constant reach: 1.65:1 against a 3:1 floor. "
            "The term is max(0px, (100vw - var(--container-max)) / 2 - var(--gutter)), "
            "spelled with the tokens and not with the lengths they hold today."
            % crossover_px)
        coeff = None
    else:
        head = reach_raw[:shift.start()]
        m = re.search(r"([\d.]+)\s*\*\s*$", head.strip())
        coeff = float(m.group(1)) if m else None
        if coeff is None:
            findings.append("--scrim-reach adds the column's displacement unprojected. A "
                            "horizontal shift of dx lands sin(--angle-a) = %.4f of itself on "
                            "the gradient line, not all of it." % sin_a)
        elif abs(coeff - sin_a) > 5e-4:
            findings.append("--scrim-reach projects the column's displacement by %.4f, and "
                            "sin(--angle-a) is %.4f at %.2fdeg. The coefficient is not a "
                            "constant — it is the angle, and re-aiming the scrim without "
                            "re-deriving it puts the plateau %.1f%% off the corner it exists "
                            "to cover." % (coeff, sin_a, angle_deg,
                                           abs(coeff - sin_a) / sin_a * 100))

    # ---- the crossover, evaluated -----------------------------------------
    rows = []
    for w in REGISTER:
        g = clamp_px(gutter_raw, w)
        if g is None:
            findings.append("--gutter is no longer the clamp(<rem>, <vw>, <rem>) this check "
                            "evaluates: %r. The reach cannot be re-derived without it."
                            % gutter_raw)
            break
        column_shift = max(0.0, (w - cmax_px) / 2.0 - g)
        added = (coeff or 0.0) * column_shift
        rows.append((w, g, column_shift, added))
        # Below the crossover the term must contribute nothing at all: the whole
        # point of keeping it zero there is that the designed composition at
        # 1280 and 1440 is byte-identical to what it was.
        if w <= 1440 and added > 1.0:
            findings.append("--scrim-reach adds %.1f px at %d, where the column has not "
                            "moved off the gutter yet. Below the crossover the scrim is the "
                            "one the composition was drawn on and may not shift."
                            % (added, w))

    if findings:
        for why in findings:
            print("%s\n    %s\n" % (rel, why), file=sys.stderr)
        print("%d finding%s in the hero scrim geometry."
              % (len(findings), "" if len(findings) == 1 else "s"), file=sys.stderr)
        return 1

    if args.verbose:
        print("  --angle-a %.2fdeg  sin %.4f   --container-max %.0f px   "
              "alpha %s (--scrim-depth)"
              % (angle_deg, sin_a, cmax_px,
                 "/".join("%.2f" % d for d in sorted(set(depths)))))
        print("  %6s  %8s  %14s  %10s" % ("width", "gutter", "column shift", "reach +"))
        for w, g, cs, added in rows:
            print("  %6d  %8.1f  %14.1f  %10.1f" % (w, g, cs, added))
        print()

    print("hero scrim: plateau follows the column at sin(%.2fdeg) = %.4f, weight %s, "
          "%d widths checked, %.0f px added at 2560 and 0 at the 1440 frame."
          % (angle_deg, sin_a, "/".join("%.2f" % d for d in sorted(set(depths))),
             len(rows), rows[-1][3]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
