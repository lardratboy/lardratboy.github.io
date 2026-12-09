# ifs-testbed-discussion

The IFS tower contact sheet and the design discussion around turning it into a streaming voxel engine. `docs/ifsandwhats.md` is the living design doc. Open questions are kept in `docs/open-questions.md` (ifsandwhats.md §11 is the old table).

Single-file pages, no build step, no dependencies. Serve the folder over HTTP.

**Where the detail is.** Each file's full description is in `docs/modules.md`. Each test's oracles, mutants and timings, every script, and the pinned world counts are in `docs/testing.md`. Each feature's story is in the doc its line below names (index: `docs/README.md`). The old CLAUDE.md is `docs/archive/CLAUDE.md.20261126`. When a file changes, update its section in modules.md, or in testing.md for a test. Add a line here only for a new file or a new rule.

## Commands

- `npm test`: the Node suite (`test/`, `destroy/test/`, `vdb/test/`, `editor/test/`), about half an hour. The slow files are stream-core, actor-core, vdb, job-core, math-core and city-core (2–5 min each). Run one file with `node --test test/<name>.test.js`. Parts that need `../block-showroom` skip without it (`BLOCK_SHOWROOM=/path`).
- **CI is nightly** (`.github/workflows/nightly.yml`): `npm test` on GitHub's runner (2 cores, 7.9 GB, ~48 min) at 08:23 UTC when main moved that day, or by *Run workflow*. The browser suite stays local. A run that ends "The operation was canceled" ran out of memory: its last `MEM` line names the file.
- `npm run test:browser`: headless Chrome **on the machine's GPU** (`--enable-gpu --headless=new`; `TESTBED_GL=software` for SwiftShader, several times slower). The 90 tests take about 44 min on the Apple GPU (2026-11-27; the old "42 in 11 min" predates many files). It skips if Chrome isn't found (`TESTBED_CHROME=/path`, `=0` to skip). Run one file with `node --test test/browser/<name>.test.js`.
- **Pointing a suite at a copy of a page**, for mutation checks: `TESTBED_PAGE` (sol-v4: lockstep, ui), `CHUNK_PAGE` (chunk), `STREAM_PAGE` (stream, ray, edit, scene and the other stream-viewer suites), `CONVERT_PAGE`, `EXPORT_PAGE`, `EXPLORE_PAGE`, `EDITOR_PAGE`. **A copy under the wrong variable runs the real page and passes.** Shorter runs: `TESTBED_QUICK=1` (lockstep), `EDIT_QUICK=1`, `SCENE_QUICK=1`.
- `npm run serve` (`serve.py`, `no-store`, so a reload never mixes fresh and cached modules), then `http://localhost:8000/` (the front page), `/sol-v4-tower-contact-sheet.html` (`?selftest` quick or `?selftest=full` runs the probes on this GPU), `/stream-viewer.html` (`?selftest` runs `streamSelftest()`).
- `node renderanim/check.mjs` holds the render film to the code: run it after changing a line a code panel names, `install()`, `FACE_OFF` or the cube index. `node animation/check.mjs` holds the explainer film's numbers.
- `node test/browser/index-shots.mjs [outdir] [filter]` (~2.5 min) remakes the front page's thumbnails, `index/*.jpg`. **A new page needs a card in `index.html` and a line in that script.** destroy/'s and editor/'s pictures come from their own `test/browser/shots.mjs`, which it copies.
- `experiments/*.mjs` regenerate the results docs and print the sketches' numbers (each in testing.md). **A script that measures times runs on an idle machine.** `docs/{hashcons,records,coverage,stream,ray,attrs,path-cost,labels,labels-kit,labels-mesh,lodacne,fractal,grammar,grammar-lod,grammar-dive}-results.md` are generated: never edit them. Readings go in the matching findings doc (testing.md names each). New bench times go in `experiments/path-cost.mjs`'s `VIEWS`, then re-fit. A bench from another browser goes in as `check: true`, since Chrome costs about twice what Safari does on the same GPU.

## Rules

### Tests

- **A mutant's text must occur exactly once in its file.** Change a mutant along with the code it names, or its test fails. Mutant copies are written beside the original, gitignored, and removed after. A child process running a suite against a mutant must run without `NODE_TEST_CONTEXT`, or it exits 0 whatever fails (vdag-core.test.js).
- **Where a mutant can make it fail, compare a long list by its first difference, not `assert.deepEqual`.** A failed deepEqual of two long arrays makes Node 22 diff them for the message (10 GB for 24k words), which runs CI out of memory (ply-core's `sameList`).
- **Simulated streamer tests pass `cost: TEST_COST`**, never measured job times, or the schedule changes from run to run.
- A new kind of row needs an **independent** count or geometry check in `core.test.js`, not just lockstep. The same goes for a new `census()` count in `dag-core.test.js`.
- `test/load-core.js` slices sol-v4 between the `TOWER CORE (pure) BEGIN` and `END` marker lines and evaluates it, so **keep that slice free of DOM and gl at load time**.
- **Pinned world counts** (scatter, math, lattice, caves, kit, dungeon, city, clay, grammar) live in `stream.test.js` and a few selftests (testing.md, "Pinned worlds"). A change to a world's layout, plan, recipes or ground moves them: regenerate them from the world's Node build.

### Twins that change together, line for line

A bug both sides share passes lockstep (`docs/lockstep-verification.md`): run both suites after any change.

- sol-v4: `classify()` (GLSL) and `classifyCPU()`, `solidExtent` / `solidExtentCPU`, `classifyBricks` / the brick compiler, `bindRow` / the pack functions (lockstep.test.js, ui.test.js). `testbed-rows.js`'s `automatonOf` mirrors `classifyCPU`, so it changes when `classifyCPU` does.
- The ray path: `classifyPages` / `traceRay` (`ray-glsl.js`) and `classifyPagesCPU` / `traceCPU` (`ray-core.js`), and `GLSL_RAY_ATTR` and `attrAtCPU` / `hitAttrCPU`. The viewer's CPU mirrors stay word for word what the textures hold (ray.test.js). A page's attribute block belongs to the page, not the shared brick, because whether a cell is shown depends on its neighbours.
- **The path rule (`chooseKinds`) is written three times**: in `stream-core.js`, in `expectedKinds` (`frameChecker`, `test/stream-core.test.js`) and in the page's `invariants()`. `rasterTMax` (GLSL, shared by the ray pass and `markTraced`) has float64 copies in `boundProbe` and `maskProbe`.
- `previewMap` (gizmo-core) and `PREVIEW_VS`: run `gizmo-core.test.js` and `previewSelftest`. The pointer's ray is `viewProj`'s arithmetic, written as `pointerRay` / `screenOf` in the page and as `rayOf` / `pageOf` in `scene.test.js`. Change them with the field of view.
- body-core's `turnMap` and scatter-core's `rotateOcc` are one map. `BODY_VS`'s `uTurn` is `turnMap` transposed. `actorSelftest` holds the pixels to `rotateOcc` for every turn and pose.
- Copies **not** kept in step: renderer-explainer.html's passes copy `renderView` (it names the viewer commit it matches). colorfields-explainer.html copies `meanUnder` (`walkTrace`) and `shadeOut`.

### Layouts decided in one place

- **Digit order is Morton, octant-major**, decided in `digitOf` / `DIGIT_Q` / `centreOf` (JS) and `digitOf` (GLSL) only. Never compute a digit any other way.
- **64-bit masks are `[lo, hi]` uint32 pairs**. Rule stacks are `Uint32Array(2*MAXL)`. End every write with `>>> 0`.
- **A record's layout** (bits 0–17 Morton cell, 18–23 mask, 24–29 pose) is decided in `chunk-core.js` (`packRecord`, `mortonOf`, `shownMask`) and decoded only in `chunk-glsl.js`'s `GLSL_DECODE`, which every shader prepends. Change the two sides together and run `chunk.test.js`.
- **An attribute word's layout** is decided in `attr-core.js` only and decoded in `GLSL_ATTR` only (run `chunk.test.js`). Reserved bits are written 0. A new field in them needs its own coarse reduction (colour's is the count-weighted mean) and its own oracle in `test/attrs.test.js`.
- **A world file's layout is decided in `vdag-core.js` only.** Files outlive code. A change to the bytes needs a new version or a new section (readers skip tags they don't know), and the old bytes must still read. The golden hashes pin the canonical bytes: if one moves, the format moved. Never edit `test/fixtures/vdag-core-541d9d6.js` (the frozen pre-ATTR reader). **A file is outside input**: the reader validates what it decodes, and anything from a file that reaches `innerHTML` goes through `esc()`. A new world kind needs a `colourOf` field that works from the descriptor and table alone, and a case in `file.test.js`.
- **`bakeDepth` (glb-core) is the one build of an asset's depth**, shared by `mesh-vdag.mjs` and `convert/`. It runs shape, skin, the union check and the words, in that order. Anything that interns between those steps moves the ids and so the file's bytes. Checks go after it and only read.

### The DAG

- **Ids are interned children-first** (a child's id is always below its parent's). `createClasses`, `census` and `prune` walk ids in order on the strength of it. `union`, `graft`, `importKeys` and `prune` keep it, like every builder.
- **Coarse counts are float64.** Past level 17 a count can't tell a node is full. **Never compare a count to 8^level: ask `isFull`.** A per-brick rule may read rounded counts, because that only makes near-equal cells tie, and ties are a function of the node.
- **`specimen-core.js` is a verbatim port** of block-showroom. Don't edit inside its slices: re-port from the sibling instead, and record new goldens only from builds that equal the sibling's.
- **Never edit `sol-v3-tower-contact-sheet.html`**, because ifsandwhats.md cites its line numbers.
- `traceTower` carries the current cell as an integer across faces. Don't re-derive it from `floor(o + t·d)`, which stalls rays (`docs/tracer-cell-carry.md`).

### Jobs, lod rules and stamps

- **A chunk job is `expandChunk` with `seams: true`**, plus the buried-chunk shortcut in `createJobRunner`, computed by job-core's `fastChunk`. Shortcuts go in the runner or `fastChunk`, never in `expandChunk`, so the dense oracles stay put. **A change to what `expandChunk` emits must reach `fastChunk` too**: `job-core.test.js` fails until it does.
- **The lod-rule rule: a brick's cells are a function of its DAG node and lod.** Per-brick rules decide per 8³ brick of coarse cells, so the apron sees what the neighbour draws. Brick dedup on the ray path, `fastChunk`'s mask cache and the stamp all rest on it. A rule that looked outside its brick would make them silently wrong (`ray-core.test.js` checks the property). **A new `lodRule`** needs its formula written again in `ruleDownsample` (`test/chunk-core.test.js`), the dense oracle, a sparse case (dense content caps every per-brick rule at "keep all", where a mutant can hide), and `fastChunk`'s masks.
- **A stamp is the seven nodes a job reads, and a word reads only inside its own chunk's box.** A job that reads anything else, such as a wider apron or a neighbour's colour, makes the cache silently wrong ("same stamp, same bytes" in `test/stream-core.test.js`). Change the stamp with the job.
- A change to which faces a record shows must keep `quadsShown` equal to `shownMask` (`chunk-core.test.js`, all 64 sets of open sides).

### Streaming, edits and colour

- **`stream-core.js` stays pure** (no DOM, no gl, no Worker) and free of the colour imports. `stream-pool.js` and the page only move messages and buffers. **A new streamer decision needs a frame invariant in `frameChecker` and the same check in the page's `invariants()`.**
- **An edit is a transaction: every frame draws one root, and `coverOf` knows nothing of edits.** Two things break that: a result of an open edit reaching the cache before its flip, or anything else being dispatched while an edit is open. `frameChecker`'s `oneRoot` and `invariants()` hold it.
- **A world's snapshot and its tailer are made together.** The alternative is a tailer made over a store imported from the snapshot's keys id for id (`makeReal`): the tailer must start where the snapshot ends (`store.maxId + 1`). A job names its root. Tails reach a worker in order on the port its jobs use. Posting a tail anywhere else lets a job read a table from its future.
- **A drop is an edit**: `setRoot` with the log's paint. Blocks and drops go through **one log** (`log-core.js`), whose delta is the tail's `ops`. A world follows one road, the one log's: the old `edits` and `scene` roads are gone, and `createTailer` throws if handed a log under their names. **A follower that loses a world list or a drop must throw, never guess.** Paint is bounds, never shape, so over-painting is the only error allowed. **"Latest" counts from op 0 of the log on both sides**: a follower numbers each op by its place in the log, never in its delta.
- **A worker's colour table follows the log by epoch and count, never count alone.** An undo followed by a different place leaves the same count with a different op on the end.
- **`pick`'s rule is a positive length inside a half-open voxel.** It divides rather than keeping `1/d`, so an exact tie is a tie (`test/edit-core.test.js`, exact fractions).
- **Colour fields are named, or baked and shipped with the snapshot** (docs/glb-colour-plan.md §3). A named one travels as a descriptor that `colourOf` resolves. A baked one is data in `snap.colour.words`, handed to restarted workers and the main-thread runner, and each side builds it over its own view. **A scene over a baked base keeps a `mean` that is the base's wherever no op touches** (`sceneField`, option A, docs/edit-saved-plan.md): a chunk no op painted keeps the bytes the base made, so a chunk rebuilt after the first op must make the same ones (`test/scene-field.test.js`, and the saved-world suites in `stream-core.test.js`). A field wrapping a baked one must keep its `mean` (`editedField` doesn't, and is only the explainer's).
- **A scene's colour is a field over its placements, not the ids** (`sceneField`). **Fields get the sample's level** as a fourth argument (`colour(x, y, z, level)`). A field that reads it, or wraps one that does, must get it from everything that samples, or a coarse cell of a placed child reads one voxel (`test/scene-field.test.js`).
- **A placement's two forms hold each other.** `bakeScene` (into the DAG) and `compositeWorld` (each child asked in its own frame) share nothing but `boxHits` and `child()`, so a change to either runs `test/scene-core.test.js`. Offsets are whole voxels and turns are Oh elements, so nothing is approximated. Outside a child is the parent's space, and only the root's edge is solid.

### The stream viewer's passes and edit mode

- **Nothing edit mode draws goes in `renderView`.** The outline, the ghost and the placement box are drawn on the canvas after the blit (`drawOutline`). **The preview** stays out too (`drawPreview`). It reads the raster's depth by hand (`rasterTMax`), so the frame must be drawn at the same size first, and sorts its cubes in the canvas's own depth buffer. Its lod rule is *any*, the bake's. Which lod it draws is `previewPlan`'s, and **a lod is drawn only when all its chunks are made**.
- **The wireframe is a pass after `renderView`** (`drawWire`). The raster's vertex shader stays one string (`rasterVS('')`); `WIRE_VS` only adds a condition. **The raster and the wireframe draw three faces a cube** (18 indices, 30 lines), the one on the eye's side of each axis, which rests on `CULL_FACE`. A new shader drawing records through `rasterVS` must draw 18 indices. The preview's and bodies' shaders draw 36.
- **Actors draw only when there are some** (`actors.A && actors.n`), so with none the frame is call for call what it was. Their pass runs after the occlusion queries and before the ray pass. **A body is turned in the shader only** (`BODY_VS`).
- **A universe draws with the turned raster program, a plain world with the plain one** (`rasterVS(…, turned)`). A change to `rasterVS` runs `universe.test.js` and `facesSelftest`. Byte for byte against a bake holds only at scale 0. A test universe sets the fog by `W.side`.
- **Occlusion's decisions live in `occlusion-core.js`.** **A skip must never change a frame at rest**: a change to the query pass (the pad, the depth state, the near test, what's a candidate) runs `occlusion.test.js`. The bench's rows without `/occlusion` run with it off, so older benches stay comparable.
- **Hidden panels still get written.** `hud()` refreshes `__stream`, and tests read the HUD's text. Anything asked for that only answers in a panel must open it (`setHud(true)`). `showPanels` is the only code that sets the panels' `hidden`.
- **Editing is on `W.edit`, which only a world with a real store has.** A kit's or file's store is its keys imported as themselves, checked at install. **A file that doesn't import as itself (a node held twice) stays a view with no tool: never give `newSceneEdit` a store whose ids aren't the snapshot's.** Worlds made real at the first `B` (`makeReal`) reach the streamer by `setStore`, never `setWorld` (which would flush). A new `W.noEdit` reason needs its case in `toolSelftest`. **An edited world saves flattened** (`flattenThis`, flatten-core.js): a baked world sampled from the one log's table over the base, never the base alone; no undo across a save; a skin over `FLAT_MAX` is refused before any word. `W.root`, `W.voxels` and `W.nodes` follow the flip (`editFlipped`), not the click.
- **The aim reads the log's root, not the shown one**, so a second click before the flip acts on what the first left. **Both tools act on release** (a press may be a drag, told from a click by `CLICK_PX`). Neither takes a pointer lock. A null `edit.pointer` means the middle of the view.
- A selftest that opens a world sets `view.clear = clearance()`, since its frames never run `move()`.

### Decisions live in the pure cores; the page hands them input

- **`camera-core.js`** moves `cam.eye`, `cam.yaw` and `cam.pitch` and nothing else. The orbit target is kept only while nothing else moves the camera (`orbitCam.seen` against `camKey()`). A new way to move the camera *as the orbit camera* must go through `camTo`. `camera.test.js` holds the page to the core run in the test file.
- **`walk-core.js`**: the page hands it the keys, the pad and the world, and puts the eye at `walkerEye`. Flying stays the default. The walker's world is the log's root through `openWorld(withHoles(...))`. **A new kind of passable stone goes in the holes, never in the DAG.** The walker follows the eye; a new input goes in `walkStep` and `walk.test.js`, with a page mutant. The sizes are dyadic on purpose, so a box clamped at a voxel face adds back to an integer.
- **`gizmo-core.js`**: **a drag is a function of where it started and the pointer's ray now** (`p.drag` is made once, at the press), and **nothing is baked or interned until Enter**. A new handle or key needs its rule in the core's test (and a mutant), and its wiring in `boxInput` (and a page mutant).
- **`actor-core.js`: actors are order-free.** Anything about another actor is read from last tick's `old`. Every random choice is `mix` of its reasons, never a stream. **After an edit the tick gets a new `dagWorld`**. **Only an edit can trap an actor**, so the page rescues only when the root moves under a population, within `reach` of `diffBox` (or within the instances a new endless window adds). A new way to move an actor must keep that, or call `rescue` itself.
- **Each world's decisions live in its core**, and a test stamps the world with arithmetic of its own: scatter-core (shared by `buildScatter` and `scatter-build.js`), lattice-core, cave-core's `cavePlan` (`voxelKind` is the oracle), kit-core's `kitPlan`, dungeon-core, city-core, clay-core and math-core. The traps:
  - Kit: draws are consumed in a fixed order, so **adding a draw anywhere moves every later choice**.
  - Caves: **THE CAP** rests on each primitive being registered in every grid cell its bounding box touches, so a primitive's distance must be a true lower bound outside its box. **POOLS** rest on the box being the chamber's ellipsoids grown by WOBBLE + 1, so a new carving primitive must enter the pool-level rule.
  - Lattice: **no spreads (`...`) over a lattice's picks, prints or blocks**, which are millions long at 128³. The repeat bound holds only when B divides the pitch. A change to `nodesPerR2` or `NODES_SHARED` must keep `lattice-core.test.js`'s budget tests passing.
  - City: **a storey's codes may depend on its tier and parity only**, because the period memo rests on it. **Hashes are uint32: shift them with `>>>`.** Integers only. The walk in `city-core.test.js` is what "rooms can be entered" means.
  - Dungeon: integers only (no `Math.log`, no `atan2`), so every engine builds the same dungeon. The walk in `dungeon-core.test.js` is what "all connected" means, and a new tile needs its faces to be its sockets.
  - Math: a new shape must stay in its frame and be one piece, or name why not in the test.

### Docs, code and outside sources

- `docs/` isn't deployed. A page's assets live beside the page, never in `docs/`.
- `vdb/` takes **no third-party code**: ask before adding any, and use outside source only after consulting the user.
- Comment like the rest of the file: a prose block that says *why*, the number that was measured, and the trap that was hit.
- Keep notes in `docs/` as you go. The user studies them afterwards.
- for our log .md files add a two-paragraph summary and lead with anything that changed a decision

## Map

Full entries are in `docs/modules.md`, in the same order.

**Pages and the testbed**
- `index.html`: the front page, a card a page; thumbnails in `index/*.jpg`. No scripts.
- `sol-v3-tower-contact-sheet.html`: the base-3 testbed. Frozen.
- `sol-v4-tower-contact-sheet.html`: the radix-4 port, the working testbed page; its probes reuse the sheet's shader pieces. docs/port-log.md, radix4-*.md.
- `testbed-rows.js`: `sliceCore`, `rowsOf`, `automatonOf` (the twin of `classifyCPU`).
- `specimen-core.js`: block-showroom's specimen generator, a verbatim port, plus the recipe sampler.

**The DAG and the chunk job**
- `dag-core.js`: the hash-consed binary voxel DAG, Oh classes, census, `isFull`, `prune`. docs/hashcons-*.md.
- `chunk-core.js`: `expandChunk`, a 64³ chunk to 4-byte records. The lod rules (`any`, `adaptive`, `shadow`, the viewer's default at detail 4) and colour (`cellAttr`). docs/expand-*.md, coverage-*.md, lodacne.md.
- `job-core.js`: `fastChunk`, `expandChunk`'s bytes faster, and `createJobRunner`. docs/job-speed-log.md.
- `baked-core.js`: a baked colour field (skin words by rank, exact means). docs/glb-colour-plan.md, glb-colour-log.md.
- `chunk-glsl.js`: `GLSL_DECODE` and `GLSL_ATTR`. `attr-core.js`: the 32-bit attribute word. docs/attributes-q13.md, attrs-*.md.
- `colours.js`: `colourOf(desc, world)`, a world's named or baked colour field.
- `chunk-viewer.html`: records as instanced cubes. `?selftest` runs the decode probe.

**Streaming and drawing**
- `stream-core.js`: the chunk virtualiser (cut, cover, streamer, raster or ray, edits, the locked lod, forests). docs/stream-*.md, edit-stream-log.md, lod-locked.md, universe-log.md.
- `stream-pool.js` + `chunk-worker.js`: the worker threads under a streamer, which keep every tail and every universe snapshot.
- `ray-core.js` + `ray-glsl.js`: the ray path (pages, bricks, `traceCPU`), off by default. docs/ray-*.md, stencil-pass.md, path-occupancy.md.
- `occlusion-core.js`: occlusion culling's decisions. docs/occlusion.md.
- `stream-viewer.html`: the viewer for every world (HUD, walking, edit mode, universes, actors, wireframe, SSAO, the shelf). docs/hud-toggle.md, world-picker.md, world-seed.md, wireframe.md, vdagssao.md, city-frame-cost.md.
- `camera-core.js`: the mouse camera (orbit, pan, dolly, push-through). docs/camera.md. `pad-core.js`: the gamepad. docs/gamepad.md.
- `walk-core.js`: walking and climbing. docs/dungeon-log.md §11.

**World files**
- `vdag-core.js` + `vdag-worker.js`: `.vdag` read and write (sections, baked ATTR, six bits). docs/fileformat.md (the specification), binaryoutput.md.
- `flatten-core.js`: an edited world as a plain baked world (the save), over dag-core's `surfaceOf`. docs/save-edits-log.md; saved worlds edited again, docs/edit-saved-log.md.

**Editing, scenes and universes**
- `edit-core.js`: a click's decisions (`place`, `pick`, the block table). docs/edit-log.md, edit-mode-log.md, realtimecsg.md.
- `log-core.js`: the one log for blocks and drops, and its follower table. docs/onelog-plan.md, onelog-log.md.
- `scene-core.js`: worlds placed in a world (`bakeScene`, `compositeWorld`, `sceneField`, `dropAt`). docs/scenegraph.md, scene-plan.md, scene-log.md, vdagplacement.md.
- `gizmo-core.js`: the placement box and its preview's lod. docs/gizmo-plan.md, gizmo-log.md.
- `universe-core.js`: worlds drawn as instances, the plane, the demo, the endless lattice. docs/universekit.md, universe-plan.md, universe-log.md.
- `tile-worlds.js` + `world-worker.js` + `endless-build.js`: the endless lattice's worlds, built in workers.

**Actors**
- `actor-core.js`: fliers, explorers and vehicles, traps and rescue. docs/actors.md, actors-log.md.
- `body-core.js`: actors' bodies and poses.

**Worlds**
- `scatter-core.js` + `scatter-build.js` + `scatter-worker.js`: the scatter world, and the page's builds in workers. docs/scatter-*.md.
- `math-shapes.js` + `math-core.js`: the math world, 45 objects on hills. docs/math-world.md.
- `lattice-core.js`: the lattice world. docs/lattice3d-*.md.
- `kit-core.js`: the kit world. docs/kit-plan.md, kit-log.md, kit-findings.md.
- `cave-core.js`: caves and mountains, with labels. docs/caves-plan.md, caves-log.md, labels-log.md.
- `dungeon-core.js`: the dungeon. docs/dungeon-log.md.
- `city-core.js`: the city. docs/city-log.md.
- `clay-core.js`: clay and flat ground. docs/clay-log.md.

**Explainers and films** (serve the folder)
- `dagskits-explainer.html`, `renderer-explainer.html`, `lod-explainer.html`, `colorfields-explainer.html`: interactive explainers on the live cores, each with a `docs/*-explainer.md`.
- `animation/`: the explainer film (animation/README.md). `renderanim/`: the render film, whose code panels are the source (renderanim/README.md).

**Tools in the browser**
- `convert/`: glb, PLY and MagicaVoxel .vox to vdag (`convert-core.js`, `ply-core.js`, `vox-core.js`, over `experiments/glb-core.mjs`). docs/convert.md.
- `export/`: a .vdag viewer and .glb exporter. docs/export.md.
- `explore/`: the DAG explorer, drawing the graph in 3D above the world. docs/explore.md.
- `destroy/`: the destruction arena, a dense grid where mass is exact. destroy/README.md.
- `vdb/`: OpenVDB to vdag, with no third-party code. vdb/README.md.
- `editor/`: the voxel painter, paint tools and DPaint's brushes on a plane in a dense ≤ 256³ grid, files as .vdag. editor/README.md.

**Corpora and notes**
- `experiments/`: measurements and corpora (`shapes.mjs`, `testbed-corpus.mjs`, `stream-sim.mjs`, the mesh tools).
- `experiments/fractal-*.mjs`: the fractal depth study (Mandelbulb, Mandelbox, Julia, IFSs at D = 11–13). docs/fractal-plan.md, fractal-findings.md.
- `grammar-core.js` + `experiments/grammar-sharing.mjs`: the cyclic grammar world (rules, the situation memo, the oracle, the colour; `grammar:<name>` in the stream viewer since step 2). docs/cyclicworld.md, grammar-log.md, grammar-findings.md. `experiments/grammar-twists.mjs`: the strut candidates for the twisting lattice (findings §8). `experiments/grammar-lod.mjs` + `grammar-lod-shots.mjs`: porous worlds at lod, step 3 (findings §10). `experiments/grammar-dive.mjs`: the dive (re-rooting) in Node, step 4 (findings §11; the page's re-root was removed, docs/dive-alternatives.md). `experiments/grammar-deep.mjs`: a deep D flown instead (findings §12; the menu goes to 38 since Q16). `experiments/grammar-colour.mjs`: a colour at every level, sketched (findings §13).
- `docs/`: notes. Start at `docs/README.md`.
- `.github/workflows/nightly.yml`: the nightly `npm test` on GitHub (testing.md, "CI").
