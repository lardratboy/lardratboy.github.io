/* PAINT CORE: the voxel editor's decisions (editor/README.md, asked for
   2026-11-28: "something similar to a 2d painting app but set inside a cube
   world, with the ability to set a plane to interact with as a drawing
   surface for voxels"). Pure: no DOM, no gl, no imports, so
   editor/test/paint-core.test.js holds every rule in Node and the page only
   hands it the pointer, the keys and the colour.

   THE GRID is a dense N³ cube of 32-bit cells, x fastest then y then z
   (i = x + N·(y + N·z)), N one of SIZES. A cell is 0 for air, or
   0xff000000 | r | g << 8 | b << 16 for a solid voxel. Read as bytes on a
   little-endian machine (every browser this runs in) that is R, G, B, A,
   so the page hands the same buffer to an RGBA8 3D texture untouched, and
   the alpha byte is "solid". The low three bytes are the rgb8 word
   colours.js packs, so a saved file's words are `cell & 0xffffff`.

   COLOUR IS RGB666 (asked for 2026-11-28: "is RGB666 an option?"; built
   the same day). The engine draws six bits a channel (attr-core's 18-bit
   word; vdag-core's six-bit baked words), so every colour the editor
   makes is snapped here, in cellRgb, to one of the 64 levels a channel the
   viewer has, held as the 8-bit value a six-bit file reads back: to6, then
   round(q · 255 / 63), attr-core's and vdag-core's rules (the test holds
   all 256 values to theirs). What is painted is what the viewer shows, a
   six-bit file holds it exactly, and a snapped colour snaps to itself, so
   PNGs copied out come back the same.

   THE PLANE is the drawing surface: an axis (0 x, 1 y, 2 z) and a layer k,
   the slab of cells [k, k + 1) on that axis. Everything a tool does is in
   the plane's own 2D coordinates (u, v), the way a paint program works in
   pixels, and cellOf turns (u, v) back into the cube. Which world axes u
   and v are (U_AXIS, V_AXIS) is decided here only:
       axis x: u = z, v = y   (a side view, y up)
       axis y: u = x, v = z   (a top view: the ground)
       axis z: u = x, v = y   (a front view, y up)
   The pointer meets the plane at its middle, k + 0.5 (rayPlane), so a cell
   painted on the plane straddles the surface drawn, and both faces of the
   slab answer the same cell whichever side the eye is on.

   TOOLS are footprints: lists of plane cells, deduplicated and clipped to
   the slice. A brush is a stamp (stampOf), a stroke the stamp dragged along
   a line between pointer samples (so a fast drag leaves no gaps), a line
   the stamp along Bresenham's cells, a rectangle or an ellipse a mask
   (filled, or the cells within `thick` 4-steps of its outside: one rule,
   so an outline is always closed), and fill a 4-connected flood over the
   cells equal to the one clicked, air included. Symmetry mirrors a
   footprint across the slice's middle in u, v or both.

   STROKES AND UNDO. Every change goes through a stroke, which keeps the
   first old value of each cell it touches; ending it gives an entry of
   (index, old, new) arrays, or null when nothing changed in the end. Undo
   writes the olds back, redo the news, in reverse and forward order. The
   grid keeps a running count and the box of cells touched since the page
   last took it (takeDirty), which is all the page uploads. */

export const SIZES = [32, 64, 128, 256];
export const AIR = 0;
/* BRICKS (2026-11-29, docs/editor-speed.md). The grid is also cut into
   bricks at two sizes, 4³ and 16³ (BRICK_SHIFTS, fine first). Each level
   keeps a count of every brick's solid cells (count, Uint16: at most 4,096)
   and a byte that is 255 when the count isn't 0 (occ, the page's R8
   texture as it stands), in g.levels. writeCell keeps both, so they are
   never rebuilt but by recount. The ray crosses an empty brick in one step
   instead of a cell at a time, which is what made a 256³ frame slow: a
   ray through empty space was up to 771 cell steps, so a frame cost its
   empty space, not its voxels (18.7 ms for an empty cube on a 2× display,
   23.9 ms for scattered dots, M2 Max).
   Two sizes because one doesn't serve both kinds of space (2× close up,
   docs/editor-speed.md): 8³ alone crossed an empty cube in 4.4 ms where
   4³ took 9.4, but on scattered dots (0.2% of cells) nearly every 8³
   brick has a voxel, nothing is skipped and the frame was slower than no
   skip at all (49 ms), where 4³ bricks are 12% occupied (23 ms). So the
   ray asks the 16³ brick first, crosses it whole when it's empty, and
   otherwise asks the 4³ brick it is in. */
export const BRICK_SHIFTS = [2, 4];
export const U_AXIS = [2, 0, 0], V_AXIS = [1, 2, 1];

export const to6 = v => Math.min(63, Math.max(0, Math.round(v * 63 / 255)));
export const from6 = q => Math.round(q * 255 / 63);
const SNAP = Uint8Array.from({ length: 256 }, (_, v) => from6(to6(v)));
export const snap8 = v => SNAP[v & 255];
export const cellRgb = (r, g, b) => (0xff000000 | SNAP[r & 255] | SNAP[g & 255] << 8 | SNAP[b & 255] << 16) >>> 0;
// A cell's six-bit levels, 0–63 a channel.
export const levelsOf = c => [to6(c & 255), to6(c >>> 8 & 255), to6(c >>> 16 & 255)];
export const rgbOf = c => [c & 255, c >>> 8 & 255, c >>> 16 & 255];
export const hexOf = c => '#' + rgbOf(c).map(v => v.toString(16).padStart(2, '0')).join('');
export const cellOfHex = h => { const n = parseInt(String(h).replace('#', ''), 16); return cellRgb(n >> 16 & 255, n >> 8 & 255, n & 255); };

/* ---- the grid ------------------------------------------------------------------ */
export function createGrid(N, cells = null){
  if (!SIZES.includes(N)) throw new Error(`createGrid: N must be one of ${SIZES.join(', ')}, not ${N}`);
  const g = { N, cells: cells ?? new Uint32Array(N * N * N), count: 0, dirty: null,
              levels: BRICK_SHIFTS.map(shift => { const nb = N >> shift; return { shift, nb, count: new Uint16Array(nb ** 3), occ: new Uint8Array(nb ** 3) }; }) };
  recount(g);
  markAll(g);
  return g;
}
export const indexOf = (N, x, y, z) => x + N * (y + N * z);
export const inside = (N, x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < N && y < N && z < N;
// The brick of a level holding cell (x, y, z): its index in the level's count and occ, x fastest like the cells.
export const brickOf = (L, x, y, z) => (x >> L.shift) + L.nb * ((y >> L.shift) + L.nb * (z >> L.shift));
// The count, and every brick's, from the cells (after cells were written other than by writeCell).
export function recount(g){
  const N = g.N, cells = g.cells, [F, C] = g.levels;
  for (const L of g.levels) L.count.fill(0);
  let n = 0;
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++){
    const row = F.nb * ((y >> F.shift) + F.nb * (z >> F.shift));
    for (let x = 0; x < N; x++, i++) if (cells[i]){ n++; F.count[row + (x >> F.shift)]++; }
  }
  // A coarse brick's count is the sum of the fine bricks inside it.
  const r = C.shift - F.shift;
  for (let z = 0, b = 0; z < F.nb; z++) for (let y = 0; y < F.nb; y++) for (let x = 0; x < F.nb; x++, b++)
    C.count[(x >> r) + C.nb * ((y >> r) + C.nb * (z >> r))] += F.count[b];
  for (const L of g.levels) for (let b = 0; b < L.occ.length; b++) L.occ[b] = L.count[b] ? 255 : 0;
  g.count = n;
  return n;
}
export function markAll(g){ g.dirty = { lo: [0, 0, 0], hi: [g.N, g.N, g.N] }; }
function mark(g, x, y, z){
  if (!g.dirty){ g.dirty = { lo: [x, y, z], hi: [x + 1, y + 1, z + 1] }; return; }
  const { lo, hi } = g.dirty;
  if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z;
  if (x >= hi[0]) hi[0] = x + 1; if (y >= hi[1]) hi[1] = y + 1; if (z >= hi[2]) hi[2] = z + 1;
}
// The box touched since the last call ({ lo, hi }, half-open), or null; and forget it.
export function takeDirty(g){ const d = g.dirty; g.dirty = null; return d; }
// Write a cell, keeping the count and the dirty box. Returns the old value.
export function writeCell(g, i, v){
  const old = g.cells[i];
  if (old === v) return old;
  g.cells[i] = v;
  const N = g.N, x = i % N, y = (i / N | 0) % N, z = i / (N * N) | 0;
  if (!old !== !v){
    // A voxel made or taken away: its bricks' counts, and occ where a count leaves or reaches 0.
    g.count += v ? 1 : -1;
    for (const L of g.levels){
      const b = brickOf(L, x, y, z);
      if (v){ if (L.count[b]++ === 0) L.occ[b] = 255; }
      else if (--L.count[b] === 0) L.occ[b] = 0;
    }
  }
  mark(g, x, y, z);
  return old;
}
export const cellAt = (g, x, y, z) => inside(g.N, x, y, z) ? g.cells[indexOf(g.N, x, y, z)] : AIR;

/* ---- the plane ----------------------------------------------------------------- */
export const createPlane = (axis = 1, k = 0) => ({ axis, k });
export function cellOf(plane, u, v){
  const p = [0, 0, 0];
  p[plane.axis] = plane.k; p[U_AXIS[plane.axis]] = u; p[V_AXIS[plane.axis]] = v;
  return p;
}
export const uvOf = (plane, p) => [p[U_AXIS[plane.axis]], p[V_AXIS[plane.axis]]];
export const planeIndex = (g, plane, u, v) => { const [x, y, z] = cellOf(plane, u, v); return indexOf(g.N, x, y, z); };
export const clampK = (N, k) => Math.max(0, Math.min(N - 1, k));

/* Where a ray (origin o, direction d) meets the plane's middle, k + 0.5:
   { u, v, t, fu, fv } (fu, fv the point in plane units, unfloored) when it
   meets it ahead of o inside the slice, else null. */
export function rayPlane(plane, N, o, d){
  const a = plane.axis, ua = U_AXIS[a], va = V_AXIS[a];
  if (Math.abs(d[a]) < 1e-9) return null;
  const t = (plane.k + 0.5 - o[a]) / d[a];
  if (!(t > 0)) return null;
  const fu = o[ua] + t * d[ua], fv = o[va] + t * d[va];
  if (!(fu >= 0 && fv >= 0 && fu < N && fv < N)) return null;
  return { u: Math.floor(fu), v: Math.floor(fv), t, fu, fv };
}

/* The cut-away: with the plane at layer k and the eye on side `side` (+1 or
   −1 along the axis), the cells strictly beyond the plane on the eye's side
   are hidden, so the slice being drawn is never behind a wall. The shader
   has the same test (index.html, RAY_FS's hidden()). */
export const cutSide = (plane, eye) => eye[plane.axis] >= plane.k + 0.5 ? 1 : -1;
export const hiddenBy = (plane, side, p) => (p[plane.axis] - plane.k) * side > 0;

/* A ray through the grid, Amanatides & Woo: the first solid cell that isn't
   `hidden` (a predicate on [x, y, z], or null), as { cell, normal, t }
   (normal the face it came in by, pointing out at the eye), or null.
   `stats`, when given, gets the number of steps taken (the tests' check
   that empty bricks are skipped).

   AN EMPTY BRICK IS ONE STEP (2026-11-29). The coarse brick is asked
   first, then (when it has a voxel) the fine one. In a brick whose occ is
   0 the ray leaves by the brick's exit face, found as the cube's entry is (the
   least of the three faces' t, in the cell step's tie order). The next
   cell is carried as an integer on the exit axis (one past the brick's
   face) and clamped into the brick on the other two, as the entry cell is
   clamped into the cube. Re-deriving every axis from floor(o + t·d) would
   be the trap docs/tracer-cell-carry.md describes: at a face the rounding
   can land back in the brick just left, and the ray stalls. The shader's
   march (index.html, RAY_FS) is this, line for line, and the browser test
   holds the two together pixel by pixel. */
export function raycast(g, o, d, hidden = null, stats = null){
  const N = g.N;
  let t0 = 0, t1 = Infinity, axis0 = -1;
  for (let a = 0; a < 3; a++){
    if (Math.abs(d[a]) < 1e-12){ if (o[a] < 0 || o[a] >= N) return null; continue; }
    let ta = (0 - o[a]) / d[a], tb = (N - o[a]) / d[a];
    if (ta > tb) [ta, tb] = [tb, ta];
    if (ta > t0){ t0 = ta; axis0 = a; }
    if (tb < t1) t1 = tb;
  }
  if (t0 > t1) return null;
  const c = [0, 0, 0], step = [0, 0, 0], tNext = [0, 0, 0], tDelta = [0, 0, 0];
  for (let a = 0; a < 3; a++){
    // The entry cell. On the entry axis the point is on the box's face, where
    // rounding may land a hair outside: the clamp puts it back in the first layer.
    const p = o[a] + d[a] * t0;
    c[a] = Math.max(0, Math.min(N - 1, Math.floor(p)));
    step[a] = d[a] > 0 ? 1 : d[a] < 0 ? -1 : 0;
    tDelta[a] = step[a] ? Math.abs(1 / d[a]) : Infinity;
    tNext[a] = step[a] ? ((c[a] + (step[a] > 0 ? 1 : 0)) - o[a]) / d[a] : Infinity;
  }
  let axis = axis0, t = t0, n = 0;
  for (; n < 3 * N + 3; n++){
    if (!inside(N, c[0], c[1], c[2])){ if (stats) stats.steps = n; return null; }
    const L = g.levels[1].occ[brickOf(g.levels[1], c[0], c[1], c[2])] ? g.levels[0] : g.levels[1];
    if (!L.occ[brickOf(L, c[0], c[1], c[2])]){
      // An empty brick: out by its exit face, the next cell carried on that axis and clamped into the brick on the others.
      const size = 1 << L.shift, hb = size >> 1, lo = c.map(v => v >> L.shift << L.shift);
      const tb = [0, 1, 2].map(a => step[a] ? (lo[a] + hb + hb * step[a] - o[a]) / d[a] : Infinity);
      axis = tb[0] < tb[1] ? (tb[0] < tb[2] ? 0 : 2) : (tb[1] < tb[2] ? 1 : 2);
      t = tb[axis];
      for (let a = 0; a < 3; a++){
        c[a] = a === axis ? lo[a] + hb + hb * step[a] - (step[a] < 0 ? 1 : 0) : Math.max(lo[a], Math.min(lo[a] + size - 1, Math.floor(o[a] + d[a] * t)));
        tNext[a] = step[a] ? ((c[a] + (step[a] > 0 ? 1 : 0)) - o[a]) / d[a] : Infinity;
      }
      continue;
    }
    if (g.cells[indexOf(N, c[0], c[1], c[2])] && !(hidden && hidden(c))){
      const normal = [0, 0, 0];
      if (axis >= 0) normal[axis] = -step[axis];
      if (stats) stats.steps = n;
      return { cell: c.slice(), normal, t };
    }
    axis = tNext[0] < tNext[1] ? (tNext[0] < tNext[2] ? 0 : 2) : (tNext[1] < tNext[2] ? 1 : 2);
    t = tNext[axis];
    tNext[axis] += tDelta[axis];
    c[axis] += step[axis];
  }
  if (stats) stats.steps = n;
  return null;
}

/* ---- footprints ---------------------------------------------------------------- */
/* The brush: `size` cells across, square or round. The cells covered are
   offsets [lo, lo + size) with lo = −floor((size − 1) / 2), so an odd brush
   centres on the cell and an even one leans to the low side, as paint
   programs do. Round keeps an offset whose centre is within r² − r/2 of the
   middle (r = size / 2): 1 is a dot, 2 a 2×2, 3 a plus, 4 a 12-cell
   rounded square, 5 a 21-cell disc (the test counts them). */
export function stampOf(size, round = true){
  const s = Math.max(1, size | 0), lo = -Math.floor((s - 1) / 2), mid = lo + (s - 1) / 2, r = s / 2, lim = r * r - r / 2, out = [];
  for (let j = lo; j < lo + s; j++) for (let i = lo; i < lo + s; i++)
    if (!round || (i - mid) ** 2 + (j - mid) ** 2 <= lim + 1e-9) out.push([i, j]);
  return out;
}
// Bresenham's cells from (u0, v0) to (u1, v1), both ends included.
export function lineCells(u0, v0, u1, v1){
  const out = [], du = Math.abs(u1 - u0), dv = -Math.abs(v1 - v0), su = u0 < u1 ? 1 : -1, sv = v0 < v1 ? 1 : -1;
  let e = du + dv, u = u0, v = v0;
  for (;;){
    out.push([u, v]);
    if (u === u1 && v === v1) return out;
    const e2 = 2 * e;
    if (e2 >= dv){ e += dv; u += su; }
    if (e2 <= du){ e += du; v += sv; }
  }
}
/* A footprint builder: cells clipped to [0, N)², once each, with the
   symmetry applied (mirror = { u, v }: across the slice's middle). A cell is
   [u, v], to take the tool's colour, or [u, v, value], a custom brush's own
   cell (0 is air: Replace mode's transparent cells). A cell added again
   takes the later value, as a later stamp covers an earlier one. */
export function createFootprint(N, mirror = null){
  const at = new Int32Array(N * N), cells = [];   // at[i]: 1 + the cell's place in `cells`, or 0
  const put = (u, v, value) => {
    if (u < 0 || v < 0 || u >= N || v >= N) return;
    const i = u + N * v, c = value === undefined ? [u, v] : [u, v, value];
    if (at[i]) cells[at[i] - 1] = c; else at[i] = cells.push(c);
  };
  const add = (u, v, value) => {
    put(u, v, value);
    if (mirror?.u) put(N - 1 - u, v, value);
    if (mirror?.v) put(u, N - 1 - v, value);
    if (mirror?.u && mirror?.v) put(N - 1 - u, N - 1 - v, value);
  };
  return { add, cells, has: (u, v) => u >= 0 && v >= 0 && u < N && v < N && at[u + N * v] > 0,
           stamp(u, v, stamp){ for (const s of stamp) add(u + s[0], v + s[1], s[2]); } };
}
// The stamp along the line from (u0, v0) to (u1, v1): a brush drag, or the line tool.
export function strokeLine(fp, u0, v0, u1, v1, stamp){ for (const [u, v] of lineCells(u0, v0, u1, v1)) fp.stamp(u, v, stamp); }

/* Shift held: a line snaps to the nearest of the eight directions, a box to
   a square (keeping the drag's signs). */
export function constrain(kind, u0, v0, u1, v1){
  const du = u1 - u0, dv = v1 - v0;
  if (kind === 'line'){
    // The nearest of the eight directions: the sectors split at 22.5° off each axis.
    const a = Math.abs(du), b = Math.abs(dv), T = Math.tan(Math.PI / 8);
    if (b < a * T) return [u1, v0];
    if (a < b * T) return [u0, v1];
    const m = Math.max(a, b);
    return [u0 + Math.sign(du) * m, v0 + Math.sign(dv) * m];
  }
  const m = Math.max(Math.abs(du), Math.abs(dv));
  return [u0 + (du < 0 ? -m : m), v0 + (dv < 0 ? -m : m)];
}

/* A box shape between two corners, both included: the rectangle, or the
   ellipse whose cell centres lie in the one inscribed in the box. Filled,
   or the cells fewer than `thick` 4-steps from a cell outside the shape
   (outside the box counts as outside), found by a breadth-first walk in from
   the outside: a closed outline at every thickness. */
export function shapeCells(kind, u0, v0, u1, v1, { filled = false, thick = 1 } = {}){
  const ua = Math.min(u0, u1), va = Math.min(v0, v1), w = Math.abs(u1 - u0) + 1, h = Math.abs(v1 - v0) + 1;
  const inShape = new Uint8Array(w * h), a = w / 2, b = h / 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++){
    if (kind === 'rect'){ inShape[i + w * j] = 1; continue; }
    const x = (i + 0.5 - a) / a, y = (j + 0.5 - b) / b;
    inShape[i + w * j] = x * x + y * y <= 1 + 1e-9 ? 1 : 0;
  }
  const out = [];
  if (filled){
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inShape[i + w * j]) out.push([ua + i, va + j]);
    return out;
  }
  // dist[c]: 4-steps from the nearest outside cell (0 unset); the walk starts at shape
  // cells with an outside 4-neighbour (distance 1).
  const dist = new Int32Array(w * h), queue = [];
  const outside = (i, j) => i < 0 || j < 0 || i >= w || j >= h || !inShape[i + w * j];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++){
    if (!inShape[i + w * j]) continue;
    if (outside(i - 1, j) || outside(i + 1, j) || outside(i, j - 1) || outside(i, j + 1)){ dist[i + w * j] = 1; queue.push(i + w * j); }
  }
  for (let q = 0; q < queue.length; q++){
    const c = queue[q], d = dist[c];
    if (d >= thick) continue;
    const i = c % w, j = c / w | 0;
    for (const [ni, nj] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]){
      if (outside(ni, nj)) continue;
      const n = ni + w * nj;
      if (!dist[n]){ dist[n] = d + 1; queue.push(n); }
    }
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++){ const d = dist[i + w * j]; if (d && d <= thick) out.push([ua + i, va + j]); }
  return out;
}

/* The flood: the plane cells 4-connected to (u, v) through cells of the
   same value as it (air floods air). */
export function floodCells(g, plane, u, v){
  const N = g.N, out = [];
  if (u < 0 || v < 0 || u >= N || v >= N) return out;
  const want = g.cells[planeIndex(g, plane, u, v)], seen = new Uint8Array(N * N), stack = [u + N * v];
  seen[u + N * v] = 1;
  while (stack.length){
    const c = stack.pop(), cu = c % N, cv = c / N | 0;
    out.push([cu, cv]);
    for (const [nu, nv] of [[cu - 1, cv], [cu + 1, cv], [cu, cv - 1], [cu, cv + 1]]){
      if (nu < 0 || nv < 0 || nu >= N || nv >= N || seen[nu + N * nv]) continue;
      if (g.cells[planeIndex(g, plane, nu, nv)] !== want) continue;
      seen[nu + N * nv] = 1; stack.push(nu + N * nv);
    }
  }
  return out;
}

/* ---- strokes and undo ----------------------------------------------------------- */
export function createStroke(g){ return { g, before: new Map() }; }
export function strokeWrite(s, i, v){
  if (s.g.cells[i] === v) return;
  if (!s.before.has(i)) s.before.set(i, s.g.cells[i]);
  writeCell(s.g, i, v);
}
/* What a tool does to the plane cells it names. A cell's value is its own
   (a custom brush's [u, v, value]) or else `colour`. `paint` writes the
   value (air too: Replace mode), `erase` writes air, `recolour` writes the
   value only over a voxel already there and never air (a paint program's
   "lock transparency"). */
export function applyCells(s, plane, cells, op, colour){
  const g = s.g;
  if (op !== 'paint' && op !== 'erase' && op !== 'recolour') throw new Error(`applyCells: unknown op ${op}`);
  for (const c of cells){
    const i = planeIndex(g, plane, c[0], c[1]), value = op === 'erase' ? AIR : c.length > 2 ? c[2] : colour;
    if (op !== 'recolour') strokeWrite(s, i, value);
    else if (g.cells[i] && value) strokeWrite(s, i, value);
  }
}
// The stroke as an undo entry { idx, old, nu }, or null when no cell ended changed.
export function endStroke(s){
  const idx = [], old = [], nu = [];
  for (const [i, o] of s.before){ const n = s.g.cells[i]; if (n !== o){ idx.push(i); old.push(o); nu.push(n); } }
  s.before.clear();
  return idx.length ? { idx: Uint32Array.from(idx), old: Uint32Array.from(old), nu: Uint32Array.from(nu) } : null;
}
/* The history: at most `limit` entries, or `cellLimit` cells in all (a
   256³ grid cleared is 16M cells, 200 MB of entry), the oldest dropped first. */
export function createHistory({ limit = 500, cellLimit = 24e6 } = {}){
  const undo = [], redo = [];
  let cells = 0;
  const size = e => e.idx.length;
  return {
    get canUndo(){ return undo.length > 0; }, get canRedo(){ return redo.length > 0; },
    get depth(){ return undo.length; },
    push(e){
      if (!e) return;
      undo.push(e); cells += size(e);
      for (const r of redo) cells -= size(r);
      redo.length = 0;
      while (undo.length > 1 && (undo.length > limit || cells > cellLimit)) cells -= size(undo.shift());
    },
    undo(g){ const e = undo.pop(); if (!e) return null; for (let j = e.idx.length - 1; j >= 0; j--) writeCell(g, e.idx[j], e.old[j]); redo.push(e); return e; },
    redo(g){ const e = redo.pop(); if (!e) return null; for (let j = 0; j < e.idx.length; j++) writeCell(g, e.idx[j], e.nu[j]); undo.push(e); return e; },
    clear(){ undo.length = 0; redo.length = 0; cells = 0; },
  };
}

/* ---- extrude ----------------------------------------------------------------------
   (asked for 2026-11-28.) Two ways of pushing a drawing into the third
   dimension, both one stroke and one undo:
     extrudeLayer  the plane's voxels carried into the n layers ahead on
                   the `dir` side (+1 or −1 along its axis), Matte: a layer
                   ahead takes them where they are solid and keeps the rest,
                   unlike copySlice (Alt+↑), which replaces the next layer
                   whole. Returns the last layer reached (the slice's end
                   stops it).
     applyDeep     a tool's cells on `depth` layers from the plane's,
                   stepping `dir`: the brush's depth, so a stroke is a slab. */
export function extrudeLayer(s, plane, n, dir){
  const g = s.g, N = g.N, src = [];
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++){ const c = g.cells[planeIndex(g, plane, u, v)]; if (c) src.push([u, v, c]); }
  let last = plane.k;
  for (let i = 1; i <= n; i++){
    const k = plane.k + dir * i;
    if (k < 0 || k >= N) break;
    applyCells(s, { axis: plane.axis, k }, src, 'paint');
    last = k;
  }
  return last;
}
export function applyDeep(s, plane, cells, op, colour, depth = 1, dir = -1){
  for (let i = 0; i < Math.max(1, depth); i++){
    const k = plane.k + dir * i;
    if (k < 0 || k >= s.g.N) break;
    applyCells(s, { axis: plane.axis, k }, cells, op, colour);
  }
}

/* ---- slice operations ------------------------------------------------------------ */
// Copy layer `from` of the plane's axis onto layer `to` (air included), in a stroke.
export function copySlice(s, plane, from, to){
  const N = s.g.N;
  if (to < 0 || to >= N || from === to) return;
  const src = { axis: plane.axis, k: from }, dst = { axis: plane.axis, k: to };
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) strokeWrite(s, planeIndex(s.g, dst, u, v), s.g.cells[planeIndex(s.g, src, u, v)]);
}
export function clearSlice(s, plane){
  const N = s.g.N;
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) strokeWrite(s, planeIndex(s.g, plane, u, v), AIR);
}
/* The plane a click on a face sets (the F key, the plane tool): the face's
   axis, at the layer just outside it (`through` false: draw on top of what
   was clicked), or through the clicked cell itself. */
export function planeOfFace(hit, through = false){
  const axis = hit.normal.findIndex(n => n !== 0);
  if (axis < 0) return null;
  return { axis, k: hit.cell[axis] + (through ? 0 : hit.normal[axis]) };
}

/* ---- custom brushes (DPaint's) ----------------------------------------------------
   A brush is an image: w × h cells, row-major, row 0 at the TOP as the slice
   panel shows it, each a cell value (0 transparent, i.e. air). It is kept
   in the panel's orientation rather than in (u, v) because that is what
   other paint programs see when it goes out as a PNG, and what the eye
   sees on every plane: a brush picked up on one plane looks the same
   stamped on another, whichever way that plane's v runs (imageFlip: v is
   drawn upward where it is y).

   The handle is the cell that sits under the pointer: the middle (the
   floor of (w − 1)/2, as stampOf's) or a corner, and stays the middle or
   that corner through every transform. */
export const imageFlip = plane => V_AXIS[plane.axis] === 1;
export const HANDLES = ['centre', 'tl', 'tr', 'br', 'bl'];
export const BRUSH_MAX = 512;
export function createBrush(w, h, px = new Uint32Array(w * h), handleMode = 'centre'){
  if (!(w >= 1 && h >= 1)) throw new Error(`createBrush: ${w} × ${h}`);
  return placeHandle({ w, h, px, handleMode, handle: [0, 0] }, handleMode);
}
export function placeHandle(b, mode = b.handleMode){
  b.handleMode = mode;
  b.handle = mode === 'centre' ? [Math.floor((b.w - 1) / 2), Math.floor((b.h - 1) / 2)]
    : [mode.includes('r') ? b.w - 1 : 0, mode[0] === 'b' ? b.h - 1 : 0];
  return b;
}
export const brushCount = b => b.px.reduce((n, c) => n + (c ? 1 : 0), 0);
/* The cells of the plane between two corners (clamped into the slice), as a
   brush: DPaint's pick-up. */
export function pickUp(g, plane, u0, v0, u1, v1, handleMode = 'centre'){
  const N = g.N, cl = x => Math.max(0, Math.min(N - 1, x));
  const ua = cl(Math.min(u0, u1)), ub = cl(Math.max(u0, u1)), va = cl(Math.min(v0, v1)), vb = cl(Math.max(v0, v1));
  const w = ub - ua + 1, h = vb - va + 1, px = new Uint32Array(w * h), flip = imageFlip(plane);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[x + w * y] = g.cells[planeIndex(g, plane, ua + x, flip ? vb - y : va + y)];
  return createBrush(w, h, px, handleMode);
}
/* The brush as a stamp on a plane: entries [i, j] (the tool's colour) or
   [i, j, value], offsets from the handle in (u, v). The modes are DPaint's:
     matte    the brush's own colours, transparent cells left alone;
     color    the brush's shape in the tool's colour;
     replace  every cell, transparent ones as air: the rectangle replaced. */
export function brushStamp(b, plane, mode = 'matte'){
  const flip = imageFlip(plane), [hx, hy] = b.handle, out = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++){
    const c = b.px[x + b.w * y];
    if (!c && mode !== 'replace') continue;
    const i = x - hx, j = flip ? hy - y : y - hy;
    out.push(mode === 'color' ? [i, j] : [i, j, c]);
  }
  return out;
}
// The transforms (DPaint's keys: x, y, z, h, H). Each gives a new brush, its handle where its mode puts it.
const remap = (b, w, h, from) => { const px = new Uint32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[x + w * y] = from(x, y); return createBrush(w, h, px, b.handleMode); };
const at = (b, x, y) => b.px[x + b.w * y];
export const flipX = b => remap(b, b.w, b.h, (x, y) => at(b, b.w - 1 - x, y));
export const flipY = b => remap(b, b.w, b.h, (x, y) => at(b, x, b.h - 1 - y));
// A quarter turn clockwise, as the panel shows it: the top-left corner goes to the top right.
export const rotate = b => remap(b, b.h, b.w, (x, y) => at(b, y, b.h - 1 - x));
// Stretch by whole numbers (double: 2, 2; DPaint's double horizontally: 2, 1). Past BRUSH_MAX a side, the brush stays.
export const stretch = (b, sx, sy) => b.w * sx > BRUSH_MAX || b.h * sy > BRUSH_MAX ? b : remap(b, b.w * sx, b.h * sy, (x, y) => at(b, Math.floor(x / sx), Math.floor(y / sy)));
/* Halve: each 2 × 2 block the first solid of its four (in reading order),
   so a line one cell thin survives; DPaint dropped every other pixel. */
export function halve(b){
  return remap(b, Math.ceil(b.w / 2), Math.ceil(b.h / 2), (x, y) => {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]){
      const sx = 2 * x + dx, sy = 2 * y + dy;
      if (sx < b.w && sy < b.h && at(b, sx, sy)) return at(b, sx, sy);
    }
    return AIR;
  });
}
// Halved until it fits `max` a side: a pasted screenshot made a brush a slice can hold.
export function fitBrush(b, max){ let n = 0; while (b.w > max || b.h > max){ b = halve(b); n++; } return { brush: b, halvings: n }; }

/* The brush as RGBA8888, row 0 at the top (an ImageData's layout): a solid
   cell its colour and alpha 255, air (0, 0, 0, 0). And back: alpha at or
   over `threshold` is a voxel of that colour, under it air. A copy and a
   paste give back the brush exactly. */
export function brushToRGBA(b){
  const out = new Uint8ClampedArray(4 * b.w * b.h);
  for (let i = 0; i < b.px.length; i++){
    const c = b.px[i];
    if (c){ out[4 * i] = c & 255; out[4 * i + 1] = c >>> 8 & 255; out[4 * i + 2] = c >>> 16 & 255; out[4 * i + 3] = 255; }
  }
  return out;
}
export function brushFromRGBA(w, h, data, threshold = 128, handleMode = 'centre'){
  const px = new Uint32Array(w * h);
  for (let i = 0; i < px.length; i++) if (data[4 * i + 3] >= threshold) px[i] = cellRgb(data[4 * i], data[4 * i + 1], data[4 * i + 2]);
  return createBrush(w, h, px, handleMode);
}
