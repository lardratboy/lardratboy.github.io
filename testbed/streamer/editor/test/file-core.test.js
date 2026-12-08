/* editor/file-core.js against oracles of its own (editor/README.md, "Files"):
     - the shape: gridShape's root is, by id in one store, dag-core's
       fromDense of the grid's solid cells, on random grids at every size;
     - the words: every solid voxel's rgb, ordered by a Morton key made here
       bit by bit (no walk);
     - the file: writeGrid then openGrid gives back the grid cell for cell,
       the view, at lod 0 at the origin, at 32, 64 and 256 (sparse); the
       file reads in vdag-core as one baked world named `editor N³` with
       six-bit words (the colours are RGB666); an empty grid is refused; an
       eight-bit file from before RGB666 opens with every colour snapped;
     - any other world: a ball written in Node with no colour opens centred
       across x and z on y = 0 at the least size that holds it, each cell
       the gamut of its place; a box too big for 256 opens at lod 1, every
       lod-1 cell solid that holds a solid voxel (the any rule), worked out
       by arithmetic; a world whose name says `editor 64³` but whose side
       isn't 64 is laid out as any world; `, edited` after the name (the
       stream viewer's save) still opens as saved;
   then mutants of file-core.js's text, written beside it and removed after. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as REAL from '../file-core.js';
import { createGrid, writeCell, indexOf, cellRgb } from '../paint-core.js';
import { createStore } from '../../dag-core.js';
import { writeVdag, readVdag } from '../../vdag-core.js';

const HERE = dirname(fileURLToPath(import.meta.url)), SRC = join(HERE, '..', 'file-core.js');
function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, n) => Math.floor(r() * n);
const firstDiff = (a, b) => { if (a.length !== b.length) return `lengths ${a.length} vs ${b.length}`; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return `at ${i}: ${a[i]} vs ${b[i]}`; return null; };

// Blobs and a floor and specks: solid runs (full nodes), air (empty ones) and surface.
function randomGrid(N, r, { blobs = 5, specks = 200 } = {}){
  const g = createGrid(N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (let y = 0; y < 2; y++) writeCell(g, indexOf(N, x, y, z), cellRgb(40, 90 + y, 30));
  for (let b = 0; b < blobs; b++){
    const c = [int(r, N), int(r, N), int(r, N)], R = 2 + r() * N / 6, col = cellRgb(int(r, 256), int(r, 256), int(r, 256));
    const lo = c.map(v => Math.max(0, Math.floor(v - R))), hi = c.map(v => Math.min(N - 1, Math.ceil(v + R)));
    for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++)
      if ((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2 < R * R) writeCell(g, indexOf(N, x, y, z), col);
  }
  for (let i = 0; i < specks; i++) writeCell(g, int(r, N ** 3), cellRgb(int(r, 256), int(r, 256), int(r, 256)));
  return g;
}
const mortonKey = (x, y, z, D) => { let k = 0n; for (let b = D - 1; b >= 0; b--) k = (k << 3n) | BigInt((x >> b & 1) | (y >> b & 1) << 1 | (z >> b & 1) << 2); return k; };

const CHECKS = {
  shape(F){
    const r = rng(11);
    for (const N of [32, 64]){
      const g = randomGrid(N, r), store = createStore(), { root, D } = F.gridShape(g, store);
      const occ = new Uint8Array(N ** 3);
      for (let i = 0; i < occ.length; i++) occ[i] = g.cells[i] ? 1 : 0;
      const dense = store.fromDense(occ, N);
      assert.equal(D, Math.log2(N));
      assert.equal(root, dense.root, `${N}³: the same node as fromDense`);
    }
  },
  words(F){
    const r = rng(12), N = 32, g = randomGrid(N, r), { store, root, D } = F.gridShape(g);
    const solid = [];
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){ const c = g.cells[indexOf(N, x, y, z)]; if (c) solid.push([mortonKey(x, y, z, D), c & 0xffffff]); }
    solid.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    assert.equal(firstDiff(F.gridWords(g, store, root, D), Uint32Array.from(solid.map(s => s[1]))), null);
  },
  async file(F){
    const r = rng(13);
    for (const [N, opts] of [[32, {}], [64, {}], [256, { blobs: 3, specks: 2000 }]]){
      const g = randomGrid(N, r, opts), view = { eye: [N * 1.3, N * 0.9, -N * 0.4], yaw: 2.2, pitch: -0.4 };
      const bytes = await F.writeGrid(g, { view });
      const { worlds } = await readVdag(bytes);
      assert.equal(worlds.length, 1);
      assert.equal(worlds[0].name, `editor ${N}³`);
      assert.equal(worlds[0].colour.kind, 'baked'); assert.equal(worlds[0].colour.bits, 6, 'saved at six bits: the colours are RGB666');
      assert.equal(worlds[0].voxels, g.count);
      const o = await F.openGrid(bytes);
      assert.equal(o.grid.N, N); assert.equal(o.lod, 0); assert.deepEqual(o.at, [0, 0, 0]); assert.equal(o.saved, true);
      assert.equal(firstDiff(o.grid.cells, g.cells), null, `${N}³ cell for cell`);
      assert.equal(o.grid.count, g.count);
      assert.deepEqual(o.view, view);
    }
    assert.throws(() => F.gridWorld(createGrid(32)), /empty/);
    // An editor file from before RGB666 (eight-bit words, colours off the six-bit levels) opens snapped.
    const old = createGrid(32);
    for (let i = 0; i < 500; i++) writeCell(old, (i * 7919) % 32 ** 3, (0xff000000 | (i * 3) & 255 | ((i * 7) & 255) << 8 | ((i * 13) & 255) << 16) >>> 0);
    const w8 = F.gridWorld(old);
    w8.colour.bits = 8;
    const o8 = await F.openGrid(await writeVdag([w8]));
    let bad = 0;
    for (let i = 0; i < old.cells.length; i++){ const c = old.cells[i]; if ((c ? cellRgb(c & 255, c >>> 8 & 255, c >>> 16 & 255) : 0) !== o8.grid.cells[i]) bad++; }
    assert.equal(bad, 0, 'an eight-bit file opens with every colour snapped');
  },
  async foreign(F){
    // A ball in a D = 6 world, no colour: 23 across, so a 32 grid.
    const S = 64, occ = new Uint8Array(S ** 3), c = [40.5, 20.5, 13.5], R = 11.5;
    for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if ((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2 < R * R) occ[x + S * (y + S * z)] = 1;
    const store = createStore(), ball = store.fromDense(occ, S);
    const view = { eye: [70, 30, -12], yaw: 1, pitch: -0.2 };
    const bytes = await writeVdag([{ name: 'ball', keys: store.snapshot().keys, root: ball.root, D: ball.D, view }]);
    const o = await F.openGrid(bytes);
    let lo = [S, S, S], hi = [0, 0, 0];
    for (let i = 0; i < occ.length; i++) if (occ[i]){ const p = [i % S, (i / S | 0) % S, i / (S * S) | 0]; lo = lo.map((v, a) => Math.min(v, p[a])); hi = hi.map((v, a) => Math.max(v, p[a] + 1)); }
    const ext = hi.map((v, a) => v - lo[a]), N = [32, 64, 128, 256].find(n => n >= Math.max(...ext));
    assert.equal(o.grid.N, N); assert.equal(o.lod, 0); assert.equal(o.saved, false); assert.equal(o.coloured, false);
    const at = [Math.floor((N - ext[0]) / 2) - lo[0], -lo[1], Math.floor((N - ext[2]) / 2) - lo[2]];
    assert.deepEqual(o.at, at);
    assert.deepEqual(o.view, { eye: view.eye.map((v, a) => v + at[a]), yaw: 1, pitch: -0.2 }, 'the view moved with the world');
    const want = new Uint32Array(N ** 3);
    for (let i = 0; i < occ.length; i++) if (occ[i]){
      const p = [i % S, (i / S | 0) % S, i / (S * S) | 0];
      want[indexOf(N, p[0] + at[0], p[1] + at[1], p[2] + at[2])] = cellRgb(70 + 170 * (p[0] + 0.5) / S, 70 + 170 * (p[1] + 0.5) / S, 70 + 170 * (p[2] + 0.5) / S);
    }
    assert.equal(firstDiff(o.grid.cells, want), null, 'the ball, placed, in the gamut');

    // A box too big for 256 at lod 0, in a D = 9 world: [10, 311) × [3, 40) × [17, 200).
    const B0 = [10, 3, 17], B1 = [311, 40, 200], s2 = createStore();
    const big = s2.fromField(9, (k, x, y, z) => {
      const s = 2 ** k, p = [x * s, y * s, z * s];
      if (p.some((v, a) => v + s <= B0[a] || v >= B1[a])) return 0;
      return p.every((v, a) => v >= B0[a] && v + s <= B1[a]) ? 1 : -1;
    });
    const o2 = await F.openGrid(await writeVdag([{ name: 'slab', keys: s2.snapshot().keys, root: big.root, D: 9 }]));
    const l0 = B0.map(v => Math.floor(v / 2)), l1 = B1.map(v => Math.ceil(v / 2)), e = l1.map((v, a) => v - l0[a]);
    assert.equal(o2.lod, 1); assert.equal(o2.grid.N, 256);
    assert.equal(o2.grid.count, e[0] * e[1] * e[2], 'every lod-1 cell holding a voxel');
    const at2 = [Math.floor((256 - e[0]) / 2) - l0[0], -l0[1], Math.floor((256 - e[2]) / 2) - l0[2]];
    assert.deepEqual(o2.at, at2);
    for (const p of [l0, l1.map(v => v - 1)]) assert.ok(o2.grid.cells[indexOf(256, p[0] + at2[0], p[1] + at2[1], p[2] + at2[2])], `corner ${p}`);

    // Names: one that lies about its side is any world; `, edited` is still saved.
    const g = randomGrid(64, rng(14)), w = F.gridWorld(g);
    const liar = await F.openGrid(await writeVdag([{ ...w, name: 'editor 32³' }]));
    assert.equal(liar.saved, false);
    const edited = await F.openGrid(await writeVdag([{ ...w, name: 'editor 64³, edited, edited' }]));
    assert.equal(edited.saved, true);
    assert.equal(firstDiff(edited.grid.cells, g.cells), null);
    assert.equal(F.sizeOfName('editor 48³'), null);
  },
};

for (const [name, check] of Object.entries(CHECKS)) test(`file-core: ${name}`, { timeout: 120000 }, async () => { await check(REAL); });

const MUTANTS = [
  ['save bits', 'export const SAVE_BITS = 6;', 'export const SAVE_BITS = 8;'],
  ['full count', 'return s === 0 ? 0 : s === 8 ** k ? 1 : -1;', 'return s === 0 ? 0 : s === 8 ** k - 1 ? 1 : -1;'],
  ['pyramid', 'c[(x >> 1) + n * ((y >> 1) + n * (z >> 1))] += q[x + p * (y + p * z)];', 'c[(x >> 1) + n * ((z >> 1) + n * (y >> 1))] += q[x + p * (y + p * z)];'],
  ['word order', 'walk(store.child(id, o), level - 1, 2 * x + (o & 1), 2 * y + (o >> 1 & 1), 2 * z + (o >> 2));\n  };\n  walk(root, D, 0, 0, 0);\n  if (r !== grid.count)',
    'walk(store.child(id, o), level - 1, 2 * x + (o >> 2), 2 * y + (o >> 1 & 1), 2 * z + (o & 1));\n  };\n  walk(root, D, 0, 0, 0);\n  if (r !== grid.count)'],
  ['word mask', 'words[r++] = cells[indexOf(N, x, y, z)] & 0xffffff;', 'words[r++] = cells[indexOf(N, x, y, z)] & 0xfcfcfc;'],
  ['saved name', 'if (own && own === 2 ** D) return { lod: 0, N: own, at: [0, 0, 0] };', 'if (own) return { lod: 0, N: own, at: [0, 0, 0] };'],
  ['edited name', "const m = /^editor (\\d+)³(?:, edited)*$/.exec(String(name ?? ''));", "const m = /^editor (\\d+)³$/.exec(String(name ?? ''));"],
  ['centre', 'at: [Math.floor((N - e[0]) / 2) - lo[0], -lo[1], Math.floor((N - e[2]) / 2) - lo[2]]', 'at: [Math.floor((N - e[0]) / 2) - lo[0], Math.floor((N - e[1]) / 2) - lo[1], Math.floor((N - e[2]) / 2) - lo[2]]'],
  ['lod', 'while (lod < D && Math.max(...ext(lod)) > MAX_N) lod++;', 'while (lod < D && Math.max(...ext(lod)) >= MAX_N / 2) lod++;'],
  ['gamut', 'else v = gamut((x + 0.5) / S, (y + 0.5) / S, (z + 0.5) / S);', 'else v = gamut(x / S, y / S, z / S);'],
  ['view', 'view = w.view?.eye ? { eye: w.view.eye.map((v, a) => v / s + r.at[a]), yaw: w.view.yaw, pitch: w.view.pitch } : null;', 'view = w.view?.eye ? { eye: w.view.eye.map((v, a) => v / s), yaw: w.view.yaw, pitch: w.view.pitch } : null;'],
];

test('every mutant of file-core is caught', { timeout: 600000 }, async t => {
  const src = readFileSync(SRC, 'utf8');
  for (const [k, [name, from, to]] of MUTANTS.entries()){
    assert.equal(src.split(from).length, 2, `mutant ${name}: its text must occur exactly once in file-core.js`);
    const file = join(HERE, '..', `mutant-file-${k}.js`);
    writeFileSync(file, src.replace(from, to));
    try {
      const M = await import(pathToFileURL(file).href);
      let caught = null;
      for (const [check, fn] of Object.entries(CHECKS)){
        try { await fn(M); } catch (e){ caught = { check, message: String(e.message) }; break; }
      }
      assert.ok(caught, `mutant ${name} survived`);
      t.diagnostic(`mutant ${name}: ${caught.check}: ${caught.message.split('\n')[0]}`);
    } finally { rmSync(file, { force: true }); }
  }
});
