/* EDITOR FILE CORE: the painted grid as a .vdag world, and any .vdag world
   as a grid (editor/README.md, "Files"). Pure, over the repo's cores, which
   it only reads: dag-core for the DAG, vdag-core for the file, colours.js
   for a world's field, chunk-core's cellMean for a coarse cell's colour.
   No DOM, so editor/test/file-core.test.js holds both ways in Node.

   It is destroy/file-core.js's road, made smaller by the grid being a cube
   of side 2^D: the world is the grid exactly, with no padding and no size
   in the name to recover.

   SAVING. The shape is built top down by dag-core's fromField from a count
   pyramid (level 1 up; a level-0 cell is the grid's), so a block of air or
   a block of stone costs one answer and only the surface is walked to the
   voxel. The colour is a BAKED field (vdag-core's ATTR): a word for every
   solid voxel in rank order, which is Morton order, at SIX bits (the
   editor's colours are RGB666, paint-core's cellRgb, so narrowing loses
   nothing; the words are 40% or more smaller), so a saved grid opens
   again here cell for cell and colour for colour, the inside included (an editor's inside is painted: a slice cut through a
   block shows it). The cost is the same as destroy's: the stream viewer's
   coarse cells average the inside too. The name is `editor N³`, and the
   view is the editor's camera in the stream viewer's convention (camera-
   core's forwardOf: yaw about +y, pitch up), so the viewer opens the file
   where the editor was looking from.

   OPENING. An editor file (its name, a cube of 2^D at 32 to 256) opens as
   itself at lod 0. Any other world opens at the finest lod at which its
   contents' box fits the largest grid, every lod cell whose node isn't
   EMPTY a voxel (the any rule), coloured by the world's field (cellMean;
   a baked one answers exactly) or by the gamut of its place in the world
   when it has none, every colour snapped to RGB666 by cellRgb (an older
   editor file saved at eight bits opens snapped too). The grid is the least size that holds the box, centred
   across x and z with the box's bottom on y = 0. */
import { createStore, createCounts, storeView, isFull, EMPTY, FIRST_NODE } from '../dag-core.js';
import { writeVdag, readVdag } from '../vdag-core.js';
import { colourOf } from '../colours.js';
import { cellMean } from '../chunk-core.js';
import { SIZES, createGrid, cellRgb, indexOf } from './paint-core.js';

export const MAX_N = SIZES[SIZES.length - 1];
export const SAVE_BITS = 6;
export const depthOf = N => Math.log2(N);
export const gridName = N => `editor ${N}³`;
/* The side from an editor file's name, or null. The stream viewer saves an
   edited world under its name and `, edited` (flattenThis), and that is
   still a cube of the same side. */
export function sizeOfName(name){
  const m = /^editor (\d+)³(?:, edited)*$/.exec(String(name ?? ''));
  return m && SIZES.includes(Number(m[1])) ? Number(m[1]) : null;
}

/* ---- saving --------------------------------------------------------------------- */
export function gridShape(grid, store = createStore()){
  const { N, cells } = grid, D = depthOf(N), counts = [null];
  // counts[k]: the solid cells under each level-k cell, (N >> k)³ of them, x fastest.
  for (let k = 1; k <= D; k++){
    const n = N >> k, p = n * 2, c = new Uint32Array(n * n * n);
    if (k === 1){
      for (let z = 0; z < N; z++) for (let y = 0; y < N; y++){ const row = N * (y + N * z), o = n * ((y >> 1) + n * (z >> 1));
        for (let x = 0; x < N; x++) if (cells[row + x]) c[o + (x >> 1)]++; }
    } else {
      const q = counts[k - 1];
      for (let z = 0; z < p; z++) for (let y = 0; y < p; y++) for (let x = 0; x < p; x++)
        c[(x >> 1) + n * ((y >> 1) + n * (z >> 1))] += q[x + p * (y + p * z)];
    }
    counts[k] = c;
  }
  const root = store.fromField(D, (k, x, y, z) => {
    if (k === 0) return cells[indexOf(N, x, y, z)] ? 1 : 0;
    const n = N >> k, s = counts[k][x + n * (y + n * z)];
    return s === 0 ? 0 : s === 8 ** k ? 1 : -1;
  }).root;
  return { store, root, D };
}
// Every solid voxel's rgb8 word, by a walk in octant order (x the low bit): Morton.
export function gridWords(grid, store, root, D){
  const { N, cells } = grid, words = new Uint32Array(grid.count);
  let r = 0;
  const walk = (id, level, x, y, z) => {
    if (id === EMPTY) return;
    if (level === 0){ words[r++] = cells[indexOf(N, x, y, z)] & 0xffffff; return; }
    for (let o = 0; o < 8; o++) walk(store.child(id, o), level - 1, 2 * x + (o & 1), 2 * y + (o >> 1 & 1), 2 * z + (o >> 2));
  };
  walk(root, D, 0, 0, 0);
  if (r !== grid.count) throw new Error(`gridWords: ${r} words for ${grid.count} voxels`);
  return words;
}
/* The grid as writeVdag's world. `view` is { eye, yaw, pitch } or null. An
   empty grid has nothing to bake, and is refused: the page says so. */
export function gridWorld(grid, { view = null, name = gridName(grid.N) } = {}){
  if (!grid.count) throw new Error('the grid is empty: nothing to save');
  const { store, root, D } = gridShape(grid);
  const words = gridWords(grid, store, root, D);
  // No source: the stream viewer takes `source.world` for a world it can build and go to.
  return { keys: store.snapshot().keys, root, D, name, view, source: null,
           colour: { kind: 'baked', skin: root, words, bits: SAVE_BITS } };
}
export const writeGrid = (grid, opts = {}) => writeVdag([gridWorld(grid, opts)], { onPhase: opts.onPhase });

/* ---- opening -------------------------------------------------------------------- */
/* The box round what's in a world at level 0, { lo, hi } (half-open), or
   null when it's empty: a walk that skips a node whose box can't move any
   bound, and takes a full node whole (isFull; a count can't tell past
   level 17). */
export function boundsOf(store, root, D, counts = createCounts(store)){
  if (root === EMPTY) return null;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const walk = (id, level, x, y, z) => {
    if (id === EMPTY) return;
    const s = 2 ** level, b = [x * s, y * s, z * s];
    if (![0, 1, 2].some(a => b[a] < lo[a] || b[a] + s > hi[a])) return;
    if (level === 0 || isFull(store, counts, id, level)){
      for (let a = 0; a < 3; a++){ lo[a] = Math.min(lo[a], b[a]); hi[a] = Math.max(hi[a], b[a] + s); }
      return;
    }
    for (let o = 0; o < 8; o++) walk(store.child(id, o), level - 1, 2 * x + (o & 1), 2 * y + (o >> 1 & 1), 2 * z + (o >> 2));
  };
  walk(root, D, 0, 0, 0);
  return { lo, hi };
}
/* Where a world goes in a grid: { lod, N, at } (at: the grid cell of the
   world's lod cell (0, 0, 0)), or null for an empty world. */
export function placementOf(store, root, D, name, counts = createCounts(store)){
  const b = boundsOf(store, root, D, counts);
  if (!b) return null;
  const own = sizeOfName(name);
  if (own && own === 2 ** D) return { lod: 0, N: own, at: [0, 0, 0] };
  const ext = l => [0, 1, 2].map(a => Math.ceil(b.hi[a] / 2 ** l) - Math.floor(b.lo[a] / 2 ** l));
  let lod = 0;
  while (lod < D && Math.max(...ext(lod)) > MAX_N) lod++;
  const e = ext(lod), lo = b.lo.map(v => Math.floor(v / 2 ** lod)), N = SIZES.find(s => s >= Math.max(...e));
  return { lod, N, at: [Math.floor((N - e[0]) / 2) - lo[0], -lo[1], Math.floor((N - e[2]) / 2) - lo[2]] };
}
// A soft gamut for a world with no colour: its place in the world, lifted off black.
export const gamut = (u, v, w) => cellRgb(70 + 170 * u, 70 + 170 * v, 70 + 170 * w);
/* A world { store, counts, root, D, name } as a grid: { grid, lod, at, saved },
   or null when it's empty. `colour` is its field or null. */
export function gridOfWorld(world, colour){
  const { store, root, D, name } = world, counts = world.counts ?? createCounts(store);
  const p = placementOf(store, root, D, name, counts);
  if (!p) return null;
  const { lod, N, at } = p, cells = new Uint32Array(N * N * N), out = new Float64Array(3), cell = 2 ** lod, S = 2 ** (D - lod);
  const walk = (id, level, x, y, z) => {
    if (id === EMPTY) return;
    if (level === lod){
      let v;
      if (colour){ cellMean(store, counts, colour, id, lod, Math.min(lod, 2), x * cell, y * cell, z * cell, out); v = cellRgb(Math.round(out[0]), Math.round(out[1]), Math.round(out[2])); }
      else v = gamut((x + 0.5) / S, (y + 0.5) / S, (z + 0.5) / S);
      cells[indexOf(N, x + at[0], y + at[1], z + at[2])] = v;
      return;
    }
    if (id < FIRST_NODE) throw new Error(`gridOfWorld: a level-${level} node is ${id}`);
    for (let o = 0; o < 8; o++) walk(store.child(id, o), level - 1, 2 * x + (o & 1), 2 * y + (o >> 1 & 1), 2 * z + (o >> 2));
  };
  walk(root, D, 0, 0, 0);
  return { grid: createGrid(N, cells), lod, at, saved: lod === 0 && sizeOfName(name) === N };
}
/* A file's bytes as a grid: the first world (or `which`), with its name, its
   view in the grid's voxels (a world point p is p / 2^lod + at), and how
   many worlds the file holds. Throws on a damaged file (readVdag's) or an
   empty world. */
export async function openGrid(bytes, { which = 0, onPhase } = {}){
  const { worlds } = await readVdag(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), { colourOf, onPhase });
  const w = worlds[which] ?? worlds[0], store = storeView({ keys: w.keys }), counts = createCounts(store);
  let colour = null;
  try { colour = w.colour ? colourOf(w.colour, { store, counts, D: w.D }) : null; } catch { colour = null; }
  const r = gridOfWorld({ store, counts, root: w.root, D: w.D, name: w.name }, colour);
  if (!r) throw new Error('the world is empty');
  const s = 2 ** r.lod, view = w.view?.eye ? { eye: w.view.eye.map((v, a) => v / s + r.at[a]), yaw: w.view.yaw, pitch: w.view.pitch } : null;
  return { ...r, name: w.name, view, worlds: worlds.length, coloured: !!colour, D: w.D };
}
