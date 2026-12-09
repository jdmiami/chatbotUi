---
name: sprite-stack-art
description: How to draw Orbit 0.6's sprite-stacked pixel objects so they look beautiful, not crude. Use before modelling, lighting or rendering any stacked-pixel object, the home ring, the GPU box, or any 2.5D pixel art in this project.
---

# Sprite-stack art for Orbit 0.6

Orbit 0.6 draws every object as **sprite stacking**: a 3D voxel model cut into flat slices, each slice
drawn rotated, squashed for the camera pitch and lifted a little above the one below. The technique is
easy; the *art* is what makes it look good or bad. The first attempt used 16x16 blocks of flat colour
and the owner called it "extremely subpar". Everything below fixed that.

Files in this folder:

- `reference-engine.js`: the working engine and the eight objects from the approved design sheet. Build
  the real objects from it rather than starting again. It loads on any page: it sets
  `window.__orbit` (`drawThing`, `getV`, `getBake`, `drawFx`, `V`, `M`, ...) and only starts the
  home-ring demo when the design-sheet markup (`#stage`, `#objs`) is present.
- `design-sheet.html`: the full approved design sheet (ring, panel, objects, decisions), engine included.
- `turnaround.cjs`: `node turnaround.cjs out.png [make,movies,...,gpu:1]` renders each object from the
  front, two three-quarter views and the back (step 6 below), on 300 x 260 canvases at 1:1.

## 1. Resolution: fine pixels, designs in a 32 grid

- Objects are **designed in 32-unit coordinates** (footprint 32 x 32, up to 32 high) and **built at
  `RES = 2`**: a 64 x 64 grid with up to 64 slices. The owner asked for higher resolution after the 32
  grid; 16 x 16 cannot hold a lens ring, a reel hole or a face at all.
- Built-in shapes (`box`, `rbox`, `cyl*`, `ell`, `seg`) test exact positions at fine density, so curves come
  out smooth for free. Your own test functions and colour rules get rounded 32-grid coordinates unless you
  wrap them in `HI(...)`; use `HI` for pictures, screen text and keyboards so they use the fine pixels.
- Decals: `decY` places a character grid at 32-grid size; `decYF` places it one fine pixel per character.
  Upscale an old 32-grid decal with `epx` (Scale2x) so diagonals stay clean instead of blocky.
- Draw at **full screen resolution** (`PX = 1`) with smoothing off and `image-rendering: pixelated`.
  Each fine voxel lands on about 1.5-2 screen pixels.
- Bakes are cropped to the occupied box (`v.bb`) and the top slice (`v.top`), so empty grid costs nothing.
- Camera: squash depth by `Q = 0.55`, lift each slice by `0.85 x scale`. When the lift is more than one
  pixel, draw each slice 2+ times at sub-steps or the sides show gaps.

## 2. Model like a prop maker, not with boxes

Use the shape kit (`box`, `rbox` rounded box, `cylX/Y/Z`, `ell`, `seg` thick line, `paint`, `decY`
pixel decal) and give every object:

- **One clear silhouette** that reads in a single glance: camera = body + lens + prism hump; projector =
  body + two reels + lens; vending machine = tall box + lit window + sign.
- **A front.** The front faces +y (toward the viewer at angle 0). Put the story there: lens, screen,
  painting, fox portrait, sign.
- **Three levels of detail:** big forms, then parts (dials, handles, feet, latches, vents), then single
  pixels (LEDs, a spark on the lens, a coloured key, screws).
- **Real material breaks:** chrome trim between leather, a neon stripe along a seam, a rubber grip.
- **Little stories:** paint tubes and a palette beside the easel, a spanner and screwdriver in the toolbox,
  terminal text and a blinking cursor on the monitor, items on the vending shelves.
- **Hand-drawn decals** for faces and pictures. Author them as character grids; draw half and mirror it
  (`mir`) for symmetric faces. Use a 3x5 pixel font for short words.
- **Carve**, don't just add: recess lenses and screens by one voxel so they sit inside a bezel; hollow a
  PC case so the glass shows the parts inside.

## 3. Colour: hue-shifted ramps, never "darker of the same"

Each material gets a **7-step ramp** built from one base colour:

- Shadows slide toward violet-blue (hue ~256) and get slightly *more* saturated.
- Highlights slide toward warm yellow (hue ~50) and lose a little saturation.
- Ordinary materials: highlights rise only about 0.3 in lightness; the darkest step is about 36% of the base.
  If highlights go further, dark leather turns lilac and everything looks washed out.
- Glowing materials (`emit`) get a brighter ramp.
- Palette is the neon night: void `#0b0820`, pink `#ff3ea5`, cyan `#2de2e6`, violet `#8a5cff`,
  yellow `#ffd23f`, lime `#7dff6a`. Warm wood, beige plastic, gold and red enamel give contrast against them.

## 4. Light it like a night scene

Per voxel, pre-computed once per model:

- **Normal** from the 5x5x5 neighbourhood (empty neighbours push the normal toward them). The floor
  counts as solid, so bottoms read as resting on the ground.
- **Ambient occlusion**: more solid neighbours = darker (creases, inside corners).
- **Edge highlight**: fewer solid neighbours = convex edge = one step brighter. This is the crisp
  top-edge pixel that pixel artists draw by hand.

Per view angle (16 buckets, baked lazily and cached; lights stay fixed while the object turns):

- **Key light** from front-upper-left. Index = `(0.1 + 0.78 x lambert) x 6 + edge - 1.6 x AO`, rounded
  onto the ramp. Front faces land on the base colour, tops one step up, right sides near the dark end.
- **Rim light**: cyan from back-right, blended in up to about 40%. This gives the neon edge on the dark side.
- **Specular**: glossy materials (chrome, glass, enamel, gold) get a white glint where the half-vector lines up.
- **Texture**: leather, wood and marble move one ramp step at random (hash) for grain. Painted pictures
  use `flat` so lighting only moves them a little.

## 5. Finish: outline, glow, ground

- **Dark outline** (`#07041a`) one pixel around the whole stack. Draw the silhouette offset by one pixel
  four ways under the object.
- **Bloom** only from glowing voxels, clustered into a few soft points. Keep it gentle (alpha ≤ 0.26,
  small radius) or it washes the object out. Add special light: projector beam cone, picture lamp, blinking cursor.
- **Speed and smoothness**: never round the angle to save work; the owner saw 1/256-turn rounding as a
  clunky, steppy spin. Instead each slice draws only its filled rectangle (`v.sb`, about 30% less to
  fill), lighting is baked per 16 angle buckets into a size-capped store (110 bakes), and the finished
  picture is reused only when the object is truly still.
- **Ring motion**: one object per 40% of the stage width dragged; a quick flick (over 0.3 px/ms) moves
  one object; release settles with a time-based ease (`1 - exp(-dt/150ms)`), so 60 Hz and 120 Hz
  screens feel the same. Faster mappings felt like the ring was flying past.
- **Slow devices** (the app's `orbit/src/shell/o6/stage.ts`): each frame's drawing time is measured;
  after 1.5 s of frames over 20 ms the ring goes lite for good (no sway, no motes), so still objects
  come from the picture store. On a 4× slowed processor that took still frames from 150 ms to 33 ms.
- **Ground**: a coloured pool of light under each object, a faint mirrored reflection (about 14%), the
  dotted orbit path, twinkling stars and drifting motes. Objects further back get a violet fog, not transparency.
- Glass is never solid: carve it away and leave one or two short diagonal glints. Long or crossing streaks
  read as an "X".

## 6. Check like an artist before showing anyone

1. Render a **turnaround** of every object (front, two three-quarter views, back) and look at it. The
   front must explain itself.
2. Look for **washed-out** colour (dark materials turning pastel), **blown-out** glow, and parts that merge
   into one blob.
3. Check at **iPhone size** (390 wide) and laptop size: objects not cut off at the edges, labels not
   covering the front object, no sideways scroll, no console errors.
4. Measure frame time on the phone view (headless Chromium, no graphics chip): about 23 ms a frame
   with the ring still and 31 ms while it turns. A real phone draws faster. Also simulate a slow
   40%-width drag (one object), a quick flick (one object) and a small slow nudge (no change).

## Pitfalls already hit

- Flat colour + top-face brightening only = crude blocks. Light it (section 4).
- Glow from every emissive voxel at high alpha = a white haze over the whole object.
- A white sign behind coloured letters washes the letters out. Use a dark panel with glowing letters.
- Bright ramps for every material make the whole scene look pastel.
- A colour rule written for 32-grid coordinates paints 2 x 2 blocks at `RES = 2`. Wrap it in `HI(...)` and
  redraw it in fine coordinates when the detail should be sharp.
