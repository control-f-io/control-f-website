# The four Expertise objects

## Website: WebGL

The four tabs in `design-system/patterns/expertise.html` share the renderer in
`design-system/assets/js/cf-expertise.js`. To update their geometry, light maps
and fallback stills from the self-contained Blender overview:

```sh
python3 scripts/expertise-objects/import-webgl.py "/path/to/expertise/web/index.html"
sh scripts/build-all.sh
```

Add `--check` to the import command to compare the exported files with
`design-system/assets/animation/expertise/`. The page loads one model at a time
through a classic script so local `file:` previews work. The original viewer's
16-second light cycle also drives eight turns of the compressor and three of the
wind rotor. If Blender meshes are renamed, added or removed, check the part IDs
in `ROTORS` against the sorted renderable meshes in each collection. The pivot
comes from the inlet cone or spinner.

The floor uses the viewer's inverse projection on the ground plane. The plate
spans two cells on each axis, with the corners at cell centres. The renderer
paints the lines across the stage using the camera position, angles and scale.
If the common hull or camera changes, update the two ratios in `posterFloor()`
so the WebP stills use the same floor.

## SVG scroll prototype and gallery

`python3 scripts/expertise-objects/objects.py` regenerates the four SVG files and
updates their inline copies in
`design-system/prototypes/expertise-scroll.html`, plus the browser gallery
`scripts/expertise-objects/preview.html`, in one operation. Run from the
repository root. `--check` fails on stale assets, stale page geometry, or missing
or duplicate drawings.

Keep details legible at mobile size:
plain foundation plates, inset apertures, one lit top face, four symmetric construction
nodes, and no x-ray overlays that cross nearer equipment. The fleet combines a
cargo ship in water, a freight train, an Airbus-inspired jet with swept wings,
two underwing engines and seated cockpit glazing, a flat-roof truck, and a
tracked excavator in balanced lanes.
The fleet's semi sits forward of the rail lane with visible screen-space
clearance. Scale assets about their ground contacts with `place()` and rebalance
their positions before enlarging the apron; extra empty ground shrinks every
vehicle relative to the scene. The semi uses separated dark tyres, compact
metal rims and a front wheel arch rather than bright concentric wheel discs.
The jet uses unstroked crown/flank shading for volume, low wing roots hidden
by the fuselage, short nacelles, and glazing clipped to the visible nose surface.
The generating set follows the radiator–engine–alternator assembly of
Rolls-Royce/mtu equipment. [REFERENCES.md](REFERENCES.md) records the official
manufacturer photographs and the visual features used in these drawings.

All four Expertise illustrations use a 0.7 px contour, including the gallery and
standalone source geometry. `assemble()` sets the common weight and the site
keeps it constant with non-scaling strokes. Connected small-bore pipework uses
`pipe_network()`: continuous rounded elbows and masked external contours avoid
the closed end caps and doubled lines produced by overlapping cylinders. End
silhouettes follow the projected circular section; never close a pipe against
a housing with a straight screen-space chord. Generator coolant, collector
branches and intake runs use the same connected geometry as the plant piping.
The renewable field has inclined solar panels on supports; the process unit's
header connects the column and storage vessel, and its motor meets its pump.

- `isolib.py` — the projection and the primitives. `+x` is 26.57° down-right, `+y`
  26.57° down-left, `+z` vertical, and every vertex comes from a lattice coordinate, so
  every edge lands on a brand angle by construction. Circles are computed rather than
  eyeballed: `_ell()` takes the singular values of the projection restricted to a lattice
  plane, which is what makes every drum, hoop, wheel, flange and rotor exact, and what
  gives `cyl()` the tangent points where a cylinder's silhouette leaves its end caps.
- `objects.py` — the four drawings.

The four are drawn in the dense, near-white register of
`foundations/illustration.html` ("Two registers"); they spent one day in the three greys
and were put back, and `isolib.py`'s header records both. Each lights one top face, runs
the whole ramp inside it, and carries four equal nodes in opposing pairs. `light_nodes_quad()` uses all four
face corners; `light_nodes_disc()` computes the four exact silhouette extrema.
`validate_symmetry()` checks the node count, equal radii, and shared centre on
every generation and `--check` run.

Regenerating is deterministic to the byte. It was not: a half-turn arc's large-arc flag
was `span > pi` on a value that is pi to the last ulp, and two of the four files came back
from another machine's libm with eleven flags flipped and nothing changed on screen.
`_arc()` now carries the tolerance. After `python3 objects.py`, the four `<svg>` blocks in
the two pages are replaced with the files verbatim, at the pages' own indentation — so
anything a page needs on one of these elements has to come out of the generator. An
orbit's `--iso-orbit-travel` is the case in point: `scripts/check-orbit-turn.py` holds
every ring to a whole number of dashes inside one part in 19.52 of its circumference,
the declarations were once added to the pages by hand, and the next regeneration wiped
them. `isolib.orbit()` derives and writes the value itself now.

Two conventions in here are load-bearing and are documented on
`design-system/foundations/illustration.html`:

**Stages are depth bands, back to front.** Each `.cf-iso__form` group carries
`data-stage`, and the page's build animation brings them up in that order. A stage is a
`<g>`, so everything in stage 2 paints over everything in stage 1 regardless of the order
it was written in — ordering the stages by depth is therefore the only assignment that is
correct as a drawing *and* as a build.

**Nothing pierces the plate.** Anything standing on a foundation stands on it: a mast is a
slender box, not a line, and a line that would run into the plate is not drawn. Hairlines
ending inside the plate are exactly what read as brittle at stage size.

The generator also writes `--vb-w` and `--iso-travel` into each `<svg>`, both derived from
the same number that produced the crop, so a re-crop cannot leave the arrival distance
behind. See `foundations/motion.html#travel`.

## The landing page's root

`python3 gen-flow-root.py` prints the geometry of `.lp-flow` — the drawing that carries
the reader from the statement's void down into the frame the four process cards are built
in — as paths and nodes ready to paste into `design-system/patterns/landing-page.html`.
It shares this directory's premise and not its library: the flow is 2-D and is not a
`.cf-iso` drawing, so it computes in the page's own 1200 × 620 units rather than on the
isometric lattice, in exact rational arithmetic.

It is here because a self-similar form is not something anyone types by hand and keeps on
the five brand angles, and because a construction may not be random at runtime — the same
paths come out every run. Three of its terminals are pinned rather than grown: flow
x 0, 600 and 1200 are frame x 0, 500 and 1000, so the three taproots must land exactly on
the frame's three verticals, two of them in its top corners.

`scripts/check-flow-terminals.py` holds the result — every terminal on the rail, the void
or another branch; every segment on a brand angle; every node on a junction — against the
*markup*, which is where a hand edit would land.

It also prints the six **values** that ride the routes, and those are generated for a
second reason: they have to add up. At any labelled point the value equals the sum of the
labelled values immediately downstream of it — 3 840 + 3 200 + 5 440 is the 12 480 that
left the void, and 1 360 + 4 080 is the 5 440 the right taproot carried. A point with
nothing labelled below it asserts nothing; unquantified is not the same as wrong.
`scripts/check-flow-values.py` holds that on the markup, together with the two facts a
number in a drawing cannot be trusted for on inspection: that its point lies exactly *on*
a segment, and that it carries `.t-label` rather than a page-local restatement of the mono
ramp. A number is the one kind of content that looks equally right whatever it says.

Which side of its own line a value sits on is computed, not chosen. A numeral is a
horizontal box on a sloped line, so eight pixels of clearance *at the point* is none at
all across the label: on the 26.57° runs the line drops 34 px over six digits and walks
back through them. A value on a line heading down-right therefore sits above it, one
heading down-left below it — the side the line is leaving — and the clearance grows across
the label instead of closing.
