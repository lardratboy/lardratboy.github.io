# The voxel painter (`editor/`)

A paint program whose canvas is a cube of voxels. You draw on a **plane**, one layer of the cube, with the tools a 2D paint program has (brush, eraser, line, rectangle, ellipse, fill, eyedropper). The plane moves through the cube a layer at a time, turns to any of the three axes, or snaps onto a face you point at. Asked for 2026-11-28: *"something similar to a 2d painting app but set inside a cube world, with the ability to set a plane to interact with as a drawing surface for voxels"*, built only inside `editor/`, since it may not be kept.

**Brushes are DPaint's, and each plane is a canvas** (added the same day: *"a brush system like dpaint, and the ability to copy and paste as RGBA8888 canvas with alpha so you could interop with normal paint programs what you pickup in one plane can be placed down in another"*). A layer is an N × N picture whose air is transparent. **B** picks up a rectangle of it as a custom brush. DPaint's keys turn and scale the brush, and every drawing tool stamps it in Matte, Color or Replace mode, on any layer of any axis. **⌘/Ctrl C** puts the brush (⇧: the whole layer) on the system clipboard as an RGBA PNG, and **⌘/Ctrl V** makes any pasted image the brush, alpha 128 and over a voxel. That changed two keys: drawing moved from B to **D**, and the plane axes from X/Y/Z to **⇧X/⇧Y/⇧Z**, because x, y, z, h and H are DPaint's brush keys.

**Colour is RGB666, and drawings extrude** (built 2026-11-28 from the answers below). Every colour snaps to the stream viewer's 64 levels a channel, so what you paint is what the viewer shows, and files save at six bits. **Alt+⇧↑↓** (or the plane's extrude buttons) carries the layer's voxels through n layers in one undo, and the brush's **depth** makes every stroke a slab that many layers thick, going away from you.

**Two decisions shape it.** First, it does **not** use the engine's renderer. The painted world is a dense grid of at most 256³, a size where one ray march through a 3D texture costs 1.5 ms a frame at 64³ and 3.8 ms at 256³ (M2 Max, headless Chrome on the GPU, 948 × 792, readback included). That first measure missed the worst case: empty space, which on a 2× display cost 18–24 ms a frame. Since 2026-11-29 the march skips it by bricks, and a 256³ frame at 2× is 1–8 ms (one scene excepted, [docs/editor-speed.md](../docs/editor-speed.md)). A stroke then uploads only the box it touched. The chunk streamer, records and lod rules would add machinery that a grid this small doesn't need. Second, **files are .vdag**, written and read through the repo's own `dag-core`, `vdag-core` and `colours.js`, which it only imports. A painting opens in the stream viewer (and its edit mode), and any .vdag opens here, at the finest lod that fits 256³. It was built inside `editor/` alone until you decided to keep it (2026-11-28). Since then it has a card on the front page (its picture painted by `test/browser/shots.mjs`), its tests run in `npm test` and `npm run test:browser`, and CLAUDE.md, `docs/modules.md` and `docs/testing.md` have their entries.

## Running it

`npm run serve`, then <http://localhost:8000/editor/>. It needs WebGL2.

| | |
|---|---|
| left drag | paint on the plane; started off the plane, it orbits |
| right drag | **erase with the brush**, DPaint's right button (its background colour is air here), in draw, eraser, line, rectangle, ellipse and fill; started off the plane, it orbits (⇧: pans) |
| Space + drag | orbit anywhere (⇧: pan) · middle drag pans · wheel zooms |
| D E L R O G I P | draw, eraser, line, rectangle, ellipse, fill, eyedropper (also `,`), plane-from-a-face |
| B | pick up a brush: drag a rectangle; **right-drag cuts** it out |
| ⇧B · `.` | the last custom brush · the built-in brush, one cell |
| x · y · z | brush: flip left-right · flip top-bottom · a quarter turn clockwise |
| h · ⇧H | brush: halve · double |
| F1 F2 F3 | brush mode: Matte · Color · Replace |
| ⌘/Ctrl C · ⇧⌘/Ctrl C | copy the brush · the whole layer, as an RGBA PNG |
| ⌘/Ctrl V | paste an image as the brush (or drop a .png on the page) |
| ⇧ click / ⇧ drag | draw: a straight line from the last point · line: 45° steps · boxes: square |
| Alt click | the eyedropper, with any tool |
| [ ] | built-in brush size (⇧: by 4) |
| ↑ ↓ (PgUp PgDn, ⇧ wheel) | move the plane a layer (⇧: 8); **Alt+↑↓ copies the layer along**, which builds a shape up layer by layer |
| Alt+⇧↑ ↓ | **extrude**: the layer's voxels carried through the next n layers (n in the plane's panel, 4 to start), keeping what's there where the layer has air; one undo, and the plane goes to the last layer |
| ⇧X ⇧Y ⇧Z | turn the plane, pivoting about the cell under the pointer |
| F / ⇧F | the plane onto the face under the pointer (the layer outside it / through that voxel) |
| V | look at the plane head-on |
| C | cut away: hide what's beyond the plane on your side, so the layer you paint is never behind a wall |
| Tab | the big view becomes the slice in 2D (and back) |
| wheel on a slice view | move the plane |
| 1–9, 0 | the first ten palette colours |
| Delete | clear the layer |
| ⌘/Ctrl Z, ⇧Z (or Y) | undo, redo |
| ⌘/Ctrl S, O | save, open a .vdag (or drop one on the page) |
| Home | reset the camera |

The panel's Brush section shows the brush with its handle, and has buttons for all of the above, plus the handle (centre or a corner), **save .png** and **load .png** (the brush, or the layer when there's no custom brush), and **at corner**, which stamps the brush with its top-left at the layer's top-left, so a whole layer copied out and edited elsewhere goes back exactly where it was. The panel also has **recolour only** (a paint program's "lock transparency": the brush changes colour where there are voxels and adds none), **mirror** in u and v across the slice's middle, round or square brushes from 1 to 32, filled or outlined shapes (an outline is as thick as the brush), the onion skin in the slice panel (the layer below, faint), grid sizes 32, 64, 128 and 256, and the brush's **depth** (1 to 32: every stroke of every tool on that many layers, the plane's first, going away from the eye; the ghost shows only the plane's layer). The colour header shows the colour's hex and its six-bit levels (0–63 a channel).

## Colour: RGB666

The stream viewer draws six bits a channel: the attribute word is 18-bit RGB (attr-core.js), and a baked .vdag keeps its words at six bits (`bits: 6`). So the editor's colours are RGB666 too. paint-core's `cellRgb`, the one place a cell's colour is made, snaps each channel to `to6` (round(v · 63 / 255), attr-core's rule) and back to the eight-bit value a six-bit file reads (round(q · 255 / 63), vdag-core's). Every way in goes through it: the picker, the hex box, the palette (whose swatches are drawn as the colour they paint), the eyedropper, pasted and loaded images, and opened files, including an editor file from before RGB666, which opens snapped. The test holds all 256 values to the engine's two rules. A snapped colour snaps to itself, so copy and paste round-trip exactly, and a six-bit file holds the grid exactly. An image from another program loses its low two bits a channel, which the viewer would have dropped anyway.

## Extrude

Two ways to push a drawing into the third dimension, each a single stroke and a single undo:
- **The layer** (`extrudeLayer`, Alt+⇧↑↓ or the extrude buttons): the plane's voxels go into the next n layers on that side, **Matte**: a layer ahead takes a voxel wherever the source has one and keeps its own wherever the source has air. Copy ↑ (Alt+↑) is different: it replaces the next layer whole, air included. The plane moves to the last layer reached (the cube's edge stops it), so you can draw on the end and extrude again.
- **The brush's depth** (`applyDeep`): every tool's cells (draw, eraser, line, rectangle, ellipse, fill, at corner, and the right button's erase) land on `depth` layers, the plane's first, stepping away from the eye. Which side is away is decided by the 3D camera, even when you draw in the slice panel. A depth-4 ellipse is a 4-thick disc, and a depth-8 erase is a hole 8 deep.

## How it's built

Three files, and the page holds no rules of its own.

- **`paint-core.js`** (pure, no imports) decides everything: the grid, the plane, the footprints, strokes and undo, the CPU ray.
- **`file-core.js`** (pure, over the repo's cores) is the grid as a .vdag, and a .vdag as a grid.
- **`index.html`** reads the pointer and keys, draws, and hands the cores their input.

**The grid** is `Uint32Array(N³)`, x fastest, then y, then z. A cell is 0 for air, or `0xff000000 | r | g << 8 | b << 16`. On a little-endian machine those bytes are R, G, B, A, so the same buffer is the RGBA8 3D texture, untouched, and its alpha byte means "solid". The low three bytes are the rgb8 word that colours.js packs, so a saved word is `cell & 0xffffff`.

**The plane** is an axis and a layer `k`, the slab `[k, k + 1)`. Every tool works in the plane's 2D coordinates (u, v), the way a paint program works in pixels. Which world axes u and v are is decided once, in `U_AXIS` / `V_AXIS`:

| plane | u | v | view |
|---|---|---|---|
| x | z | y | side, y up |
| y | x | z | top: the ground |
| z | x | y | front, y up |

The pointer meets the plane at its middle, `k + 0.5`, so a painted cell straddles the drawn surface and either side of the slab answers the same cell. The slice panel draws v upward where v is y, and downward on the ground, like a map. Head-on (V) from above, or from +z, puts the screen's axes where the panel has them. From the other sides you see the panel's mirror, which no camera on that side can avoid.

**Tools are footprints**, lists of plane cells deduplicated and clipped to the slice:

- a brush stamps along a Bresenham line between pointer samples, so a fast drag leaves no gaps;
- a line is the same, between two clicks;
- rectangles and ellipses are masks, filled or outlined. The outline is every shape cell within `thick` 4-steps of a cell outside the shape, found by one breadth-first walk, so it is closed at every thickness;
- fill is a 4-connected flood over cells equal to the one clicked (air floods air), shown on hover before the click;
- mirror adds the images of each cell.

A tool's footprint is shown before you click, as ghost voxels in the 3D view and tinted cells in the slices: the brush colour for paint, dark for the eraser, the colour over existing voxels only for recolour.

**Strokes and undo.** Every change goes through a stroke, which keeps the first old value of each cell it touches. Ending it gives `(index, old, new)` arrays, or nothing when no cell changed in the end. The history holds 500 strokes, or 24M cells in all (a cleared 256³ grid is 16M cells), and drops the oldest first. The grid keeps a running voxel count and the box of cells touched since the last frame, which is all the page uploads. It also keeps **bricks** at two sizes, 4³ and 16³: each brick's count of solid cells and a byte that is 255 when the count isn't 0 (`g.levels`, kept by `writeCell`), which the page uploads as two small R8 textures for the march to skip empty space by (below).

**The draw** is one full-screen fragment shader, `RAY_FS`. It marches the 3D texture with Amanatides & Woo's DDA, and the same pass draws the plane (its cell grid fades where cells shrink under about 3 pixels), the tool's ghost from an N × N overlay texture, the cut-away, the floor grid, and the hover outline on the face the plane tool would take. Faces get Minecraft-style corner occlusion, from the eight cells around the cell in front of the face, blended across it. The pass writes the hit's depth, so a second pass of lines (the cube's edges, x red, y green, z blue from the origin, and the plane's rim) is depth-tested against the voxels. Frames are drawn only when something changes.

**Empty space is skipped** (2026-11-29, [docs/editor-speed.md](../docs/editor-speed.md)). A frame used to cost its empty space, not its voxels: a ray stepped a cell at a time until it hit something or left the cube, up to 771 steps at 256³, so an empty cube or scattered strokes on a 2× display took 18–24 ms a frame (worse close up). Now the march asks the 16³ brick it is in, crosses it in one step when it is empty, and otherwise asks the 4³ brick. Leaving a brick works like entering the cube: the exit face is the least of three faces' t, the next cell is carried as an integer on that axis and clamped into the brick on the other two. Two sizes, because 8³ alone was fastest through open space but slower than no skip at all on scattered dots, where nearly every 8³ brick holds a voxel. The bricks in the plane's layer aren't skipped while a ghost is shown, because the ghost's cells are in the overlay, not the grid. Each level's occupancy is read once a brick, not every cell. The slice panel, which every hover redraws, allocates nothing per cell any more, and a solid cell is written to the image as its own word.

**The twin.** The shader's march and `paint-core`'s `raycast` are one algorithm written twice: the same entry cell, the same steps, the same order when axes tie, the same brick skip, and the same cut-away test (`hiddenBy` / `hidden()`). The browser test holds them together pixel by pixel. Change one, and change the other.

## Brushes (DPaint's)

A custom brush is an image: w × h cells, **row 0 at the top as the slice panel shows it**, each a cell value with 0 for transparent. It is kept in the panel's orientation rather than in (u, v), because that is what another paint program sees when it goes out as a PNG, and what the eye sees on every plane. The ground's v (z) runs down the panel and an upright plane's v (y) runs up (`imageFlip`), so `pickUp` and `brushStamp` turn the rows over as each plane needs. A brush picked up on the ground and stamped on a wall looks the same in both panels, and the tests pick it up again from the wall to check.

- **Pick-up** (B) takes the rectangle between two corners as the brush (a right-drag also clears it), then switches to the draw tool, as DPaint did.
- **The handle** is the cell under the pointer: the middle (`floor((w − 1)/2)`, as the built-in brushes have it) or a corner, kept through every transform.
- **Modes** decide the stamp. **Matte** uses the brush's own colours and leaves its transparent cells alone. **Color** uses its shape in the current colour. **Replace** writes every cell, transparent ones as air. Recolour-only still applies: the brush's colours land only on voxels already there.
- **The right button erases with the brush**, as DPaint's drew with the background colour: the same tool and the same stamp, writing air. A custom brush erases its own shape (in Replace mode, its whole rectangle), and a right-click with fill empties the region. On the plane the right button is the tool's; off it, it orbits, as the left button does, so a trackpad's two-finger drag still turns the camera from the empty space around the cube.
- **Every drawing tool uses the brush**: draw stamps it along the drag, line along the line, and an outlined rectangle or ellipse along its one-cell edge (DPaint's way; filled shapes stay the plain colour). The eraser erases the brush's shape.
- **Transforms**: x and y flip it, z turns it a quarter clockwise, ⇧H doubles it (up to 512 a side), and h halves it. Halving keeps, from each 2 × 2 block, the first solid cell in reading order, so a line one cell thin survives (DPaint dropped every other pixel).
- **RGBA**: out, a solid cell is its colour at alpha 255 and air is (0, 0, 0, 0). In, alpha 128 and over is a voxel. Copying and pasting gives back the brush exactly: the image is decoded with `colorSpaceConversion: 'none'` and `premultiplyAlpha: 'none'`, and the browser test holds that through the real clipboard. A pasted image bigger than the grid is halved until it fits.
- **The ghost** shows the brush as itself. The overlay texture is RGBA, holding each footprint cell's own value: alpha 255 is a cell to paint in its colour, alpha 1 a cell made air (dark), and alpha 128 inside a pick-up's rectangle (yellow).

**The clipboard and other programs.** Copy writes `image/png` through `navigator.clipboard.write`, with the PNG handed to the `ClipboardItem` as a promise, which Safari requires. Paste reads the browser's own paste event, which needs no permission. The **paste** button uses `navigator.clipboard.read`, which may ask. Whether alpha survives a trip through another program is up to that program: some apps put a flattened image on the macOS clipboard, and then the brush comes back as an opaque rectangle. **save .png** and **load .png** (or dropping a PNG) always keep alpha.

## Files

`file-core.js` follows `destroy/file-core.js`, made smaller because the grid is a cube of side 2^D: the world *is* the grid, with no padding and no size to recover from the name.

- **Saving.** The shape is built top down by `fromField` from a count pyramid, so a block of air or of stone costs one answer and only the surface is walked to the voxel. The colour is a **baked** field, a word for every solid voxel (the inside too: a slice through a block shows it) in Morton order, at **six bits** (the colours are RGB666, so nothing is lost), so a painting reopens here cell for cell. The name is `editor N³`. The view is the camera, in the stream viewer's convention (camera-core's `forwardOf`), so the viewer opens the file where the editor was looking from. `source` is null, because the viewer reads `source.world` as a world it can build and go to.
- **Opening.** An editor file (its name, a cube of 32 to 256, and `, edited` after it from the viewer's save) opens as itself. Any other world opens at the finest lod whose content box fits 256, every lod cell whose node isn't EMPTY a voxel (the any rule), coloured by the world's field (`cellMean`), or by the gamut of its place when it has none. It sits in the least grid that holds it, centred across x and z, with its bottom on y = 0, and the view moves with it.
- An empty grid isn't saved (there is nothing to bake).

Measured in Node on a painted scene (a 4-deep ground, a hollow box, a ball), M2 Max:

| grid | voxels | file | save | open |
|---|---|---|---|---|
| 64³ | 27,860 | 3 KB | 20 ms | 19 ms |
| 128³ | 140,239 | 10 KB | 20 ms | 47 ms |
| 256³ | 771,085 | 41 KB | 83 ms | 244 ms |

(At six bits, since RGB666; at eight the files were 4, 12 and 51 KB. These times were taken with the browser suite running beside them, so they're a little high.)

So both run on the page's thread, with no worker.

## Tests

The Node ones run in `npm test` and the browser one in `npm run test:browser`. Each runs alone too:

- `node --test editor/test/paint-core.test.js` (about 2.5 s). Each rule against an oracle of its own: the (u, v) table by hand; `rayPlane` by aiming a ray through a known cell; `raycast` against a brute force over every solid cell's box, with and without the cut-away; the stamp's counts (1, 4, 5, 12, 21) and symmetry; Bresenham's cells within half a cell of the true line; the box shapes against Manhattan distance to the outside; snapping against the nearest of eight angles; the flood against relaxation; random strokes undone to the start and redone to the end, with the count and the dirty box kept. The custom brush: flips, the quarter turn, double then halve, halving's first solid, the handles, RGBA out and in (alpha 128 solid, 127 air), the three modes as stamps, row 0 the top of the panel on every axis, and a brush picked up on one plane, stamped on another (any axes) and picked up again unchanged. RGB666: every 8-bit value against vdag-core's `sixBitWords` and attr-core's `to6`, 64 levels, a snapped value snapping to itself. Extrude: `extrudeLayer` against a cell-by-cell rule (ahead within reach takes the source's voxel where it has one), the last layer reached, and `applyDeep`'s layers counted. The bricks: each level's counts and occupancy against counts of its own after strokes, undo and redo; the ray on sparse grids, where most bricks are empty, against the brute force and against the plain march (every brick marked full), including rays through cell corners exactly; one step a 16³ brick across an empty cube, and under a step every two cells on scattered dots. **52 mutants**, each caught by the check that owns its rule.
- `node --test editor/test/file-core.test.js` (about 4 s). The shape is `fromDense`'s node, id for id. The words follow a Morton key built bit by bit. A grid round-trips cell for cell at 32, 64 and 256, view included. A foreign ball is placed and gamut-coloured by arithmetic. A box too big for lod 0 opens at lod 1 with the any rule. Names that lie are handled. Six-bit files, and an eight-bit file from before RGB666 opening snapped. **11 mutants.**
- `node --test editor/test/browser/editor.test.js` (about 3 min, headless Chrome on the GPU, through the repo's harness). Real mouse and keys: a click paints the cell under the pointer; a size-3 drag sampled three cells apart paints the whole line; Ctrl+Z and Ctrl+Shift+Z work. **The twin**: about 2,300 sample pixels, GPU red where the CPU ray says a voxel and nowhere else, with blobs loaded whole and a rectangle painted on top by the mouse (a partial upload), then again with the cut-away. Then ↑, ⇧X's pivot, F's face, a click in the slice panel and in Tab's big slice, and saving and opening through the real Save button and file input. **The brush**:
- B and a real drag pick up `pickUp`'s rectangle;
- z then x turn and flip it;
- a click stamps it on a plane of another axis as `brushStamp` says, the same picture;
- the ghost's pixels are the brush's own colours;
- F3 writes air, and a right-drag cuts;
- the picker, the hex box and a swatch give RGB666 colours, and a pasted PNG's colours are snapped;
- Alt+⇧↑ extrudes a layer over one with its own voxels as `extrudeLayer` says, and one undo takes it back; depth 3 makes a click three layers deep, as `applyDeep` says;
- the right button erases the brush's shape, and a right-drag erases along a line, while off the plane it still orbits;
- ⌘C puts a PNG whose RGBA is the brush's on the real clipboard, the browser's own ⌘V brings it back exactly, ⇧⌘C copies the whole layer, and alpha 100 pastes as air. A painting written in Node opens in the **stream viewer**, named `editor 64³`, with baked colour from the file, its voxel count and the editor's eye. **29 page mutants**, run through the same probe, five of them the shader's brick skip (the ghost's layer, the exit carry and face, the occupancy upload, the coarse texture's unit). The ghost check reads its pixels with the plane hidden, because the plane's tint shows the overlay's colours too and would hide a ghost the march skipped.
- `node editor/test/browser/bench.mjs` (about 8 min, on an idle machine): the frame's cost by scene (empty, dots, ground, shells, strokes, ball), view and pixel density, against a copy of the page with the skip turned off (each scene's sample pixels checked to be the same), the CPU cost of a hover, and painting drags with big brushes. `EDITOR_BENCH_N`, `EDITOR_BENCH_DPR` choose the size and densities. Its readings are in [docs/editor-speed.md](../docs/editor-speed.md).

Four mutants first tried here were **equivalent**, which is worth knowing:

- In the shader, `round` for `floor` in the entry cell changes nothing that can be seen. A march started one cell off on a side axis puts itself right at that axis's next cell boundary, so only a voxel on the cube's own face could show the difference. Node's raycast test, which compares exact cells, does catch it on the CPU side.
- Bresenham's `<=` for `<` only picks the other of two equally good cells at a tie.
- Letting the outline's BFS go a ring deeper changes nothing, because the output filter drops that ring again.
- (2026-11-29) The brick exit's tie order, `<=` for `<`: either way through an exact corner is a right answer, as with the cell step's.

Each was swapped for a fault the checks can see.

## Not done, and what to decide (answered 2026-11-28)

- **Keep it?** If so, it needs a card on the front page (`index.html`, `test/browser/index-shots.mjs`), its tests in `npm test` / `npm run test:browser`, a CLAUDE.md map line and a `docs/modules.md` section.

[BPT: keep it makes a nice addition to our mix of tools ]

**Done:** a card on the front page under Apps, `index/editor.jpg` from `editor/test/browser/shots.mjs` (copied by `index-shots.mjs`, like destroy/'s), `editor/test/*.test.js` in `npm test`, `editor/test/browser/*.test.js` in `npm run test:browser`, `EDITOR_PAGE` for mutation checks, a CLAUDE.md map line, a modules.md section and testing.md entries.

- **Bigger than 256³.** Past that, a dense grid and one texture stop being cheap (512³ is 512 MB of cells). Growing would mean painting into a DAG (the stream viewer's edit road) rather than a grid.

[BPT: 256^3 is fine for now while we design ]

**Kept** at 256³.

- **More of DPaint**: the other modes (Smear, Shade, Blend, Cycle), bending and stretching a brush to any size, rotating by any angle, the brush as a fill pattern, a spare page (J), and DPaint's tool letters throughout (only its brush keys are here: its v, c, e and f would move the line, ellipse and fill keys).

[BPT: the basic brush operations we currently have are enough, spare j page would just confuse I think ]

**Kept** as they are: no more modes, no spare page.

- **More paint-program features**: a layer-range "extrude", gradients, a 3D brush (a ball, or a stack of layers picked up at once), painting on surfaces rather than on the plane, and `.vox` export (the palette is unbounded here; .vox has 255 colours).

[BPT: extrude and a general perpendicular along the view axis might be nice ]

**Extrude: built** (2026-11-28, "build RGB666 and extrude"): the layer through n layers, and the brush's depth (above, "Extrude"). **The perpendicular: on hold** while you think about what makes the most sense. It could mean any of:
- (a) the plane **follows the view**: as you orbit, it turns to whichever of x, y, z is nearest the view direction, through the cell under the pointer. This is cheap, and everything else stays as it is.
- (b) a **truly oblique plane**, square to the view: a tilted slab of voxels (the cells whose centres lie within half a cell of it), painted by projecting the brush onto it. This is a bigger change: a tilted plane's cells aren't a grid, so the slice panel, the brush image and fill all need redefining on it.
- It could also mean an extrude **along the view direction**: the stroke pushed away from the eye into the cube.

- **The palette** is 32 colours of my own plus a picker and the last 8 used. There is no palette file.

[BPT: is RGB666 an option? ]

**Yes, and it fits the engine.** The stream viewer draws six bits a channel: the attribute word is 18-bit RGB (attr-core.js, Q13), and vdag-core already writes baked words at six bits (`bits: 6`, each channel `to6` of the byte, widened back to round(q · 255 / 63)). Today the editor keeps eight bits, so two colours that differ only in their low two bits look different here and the same in the viewer. An RGB666 editor would snap every colour that comes in (picker, hex box, palette, eyedropper, a pasted or loaded PNG, an opened file) to the 64 levels a channel the viewer has, and save at `bits: 6`. Then what you paint is exactly what the viewer shows. A snapped colour snaps to itself, so a copy and paste still round-trips exactly. Files get smaller too, though flat painted colours already gzip well. The cost: an image pasted from another program loses its low two bits, which the viewer would drop anyway. **Built** (2026-11-28): above, "Colour: RGB666".
