/* The dive, in Node: does a re-root change what's drawn? (docs/cyclicworld.md
   step 4, H9; the readings are docs/grammar-findings.md §11)

     node experiments/grammar-dive.mjs            # D = 10, ~1 min; writes the results doc
     node experiments/grammar-dive.mjs --print    # prints only

   Regenerates docs/grammar-dive-results.md.

   A re-root (grammar-core's reroot) replaces the world by the box of side
   2^(D − p) around the eye, built p levels deeper at the same D. The plan's
   conjecture: with every body its own coarse image, the new world's lod
   l + p is the old world's lod l over the same space, so only the lods
   below p gain detail and the re-root can't be seen. This holds it to
   that, cell for cell, as `expandChunk` makes them with `seams: true` (what
   a job makes), for every grammar in the menu, at boxes around solid voxels
   picked by a fixed walk, under the rules the viewer offers:

   - **kept**: the cells the lod rule keeps, buried ones too (`cells: true`).
     The rule's own decision, before faces.
   - **shown**: records, with their face masks. A record of a cell on the
     box's face can show a face the old world hid behind a neighbour outside
     the box: that's the **edge** (H11), counted apart.
   - **colour**: the attribute word, for the two ways a colour can follow a
     re-root (reroot's `colour`: 'fixed' and 'root', findings Q6).
   - **tail**: the border tail, the buried boundary cells an open side shows.

   Old lods compared are those whose 8³ bricks the box's half-side grid
   aligns with (corner a multiple of 8·2^l), so a per-brick rule sees the
   same bricks in both worlds: l ≤ D − p − 4. Poses are left out (no
   classes): they're the debug colour mode's, and a deeper world's nodes
   are other nodes. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, createCounts, EMPTY, FULL } from '../dag-core.js';
import { expandChunk, cellOf, maskOf, mortonXYZ, CHUNK_SIDE } from '../chunk-core.js';
import { attrRGB } from '../attr-core.js';
import { colourOf } from '../colours.js';
import * as G from '../grammar-core.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE);
const args = process.argv.slice(2), arg = k => { const a = args.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const MAIN = import.meta.url === `file://${process.argv[1]}`;
const D0 = +(arg('D') || 10), PRINT = args.includes('--print') || D0 !== 10;
export const RULES = ['any', 'shadow', 'adaptive'];
const NAMES = [...G.GRAMMAR_WORLDS.map(w => w.name)];

/* A solid voxel's centre, by a fixed walk down non-empty children: the
   page re-roots only near solid, so the boxes are where an eye would be. */
export function solidVoxel(store, root, D, seed){
  let id = root, h = seed | 0;
  const v = [0, 0, 0];
  for (let k = D - 1; k >= 0; k--){
    const opts = [];
    for (let o = 0; o < 8; o++) if (id === FULL || store.child(id, o) !== EMPTY) opts.push(o);
    h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) + 0x297a2d39 | 0;
    const o = opts[(h >>> 0) % opts.length];
    v[0] |= (o & 1) << k; v[1] |= (o >> 1 & 1) << k; v[2] |= (o >> 2) << k;
    if (id !== FULL) id = store.child(id, o);
  }
  return v.map(x => x + 0.5);
}

/* An eye `up` voxels over a solid voxel with that much air above it (and two
   more), the first the walk finds: where the page would re-root, for the
   shots and test/browser/dive.test.js. Offset (+3, −4) off the column so a
   view down at an angle sees the voxel. */
export function airAbove(name, D, up, seed0 = 1){
  const V = G.validate(G.grammarByName(name)), O = G.oracleOf(V, D), st = createStore(), b = G.buildGrammar(st, V, D);
  for (let i = seed0; ; i++){
    const p = solidVoxel(st, b.root, D, i).map(Math.floor);
    let y = p[1];
    while (y < 2 ** D && O(p[0], y, p[2])) y++;
    if (y + up + 2 >= 2 ** D) continue;
    let clear = true;
    for (let d = 0; d < up + 2 && clear; d++) clear = !O(p[0], y + d, p[2]);
    if (clear) return [p[0] + 0.5 + 3, y + up, p[2] + 0.5 - 4];
  }
}

/* Every cell a world draws at one lod inside a box of cells [lo, lo + n)³,
   keyed by box-relative position: kept (all), shown (records: mask and
   word), tail. Chunks are those that overlap the box. */
function cellsOf(world, lod, lo, n, rule, colour){
  const { store, root, D, counts } = world, span = CHUNK_SIDE, out = { kept: new Set(), shown: new Map(), tail: new Map() };
  const c0 = lo.map(v => Math.floor(v / span)), c1 = lo.map(v => Math.floor((v + n - 1) / span));
  const key = (x, y, z) => x | y << 10 | z << 20;
  for (let cz = c0[2]; cz <= c1[2]; cz++) for (let cy = c0[1]; cy <= c1[1]; cy++) for (let cx = c0[0]; cx <= c1[0]; cx++){
    const ch = expandChunk(store, root, D, { lod, cx, cy, cz }, { lodRule: rule, counts, colour, seams: true, cells: true });
    const at = (x, y, z) => {
      const r = [cx * span + x - lo[0], cy * span + y - lo[1], cz * span + z - lo[2]];
      return r.every(v => v >= 0 && v < n) ? key(...r) : -1;
    };
    for (const p of ch.cells){ const k = at(p & 255, p >> 8 & 255, p >> 16); if (k >= 0) out.kept.add(k); }
    ch.records.forEach((r, i) => {
      const k = at(...mortonXYZ(cellOf(r)));
      if (k < 0) return;
      (i < ch.borderStart ? out.shown : out.tail).set(k, [maskOf(r), ch.attrs ? ch.attrs[i] : 0]);
    });
  }
  return out;
}
const outward = (k, n) => {
  const x = k & 1023, y = k >> 10 & 1023, z = k >> 20;
  return (x === n - 1 ? 1 : 0) | (x === 0 ? 2 : 0) | (y === n - 1 ? 4 : 0) | (y === 0 ? 8 : 0) | (z === n - 1 ? 16 : 0) | (z === 0 ? 32 : 0);
};
const symDiff = (a, b) => { let d = 0; for (const k of a) if (!b.has(k)) d++; for (const k of b) if (!a.has(k)) d++; return d; };

/* One old lod against the new world's lod + p, over the box. */
function compare(A, B, n){
  const row = { kept: A.kept.size, keptDiff: symDiff(A.kept, B.kept), shown: A.shown.size, equal: 0, edge: 0, mask: 0, colour: 0, colourMax: 0,
                tailOld: A.tail.size, tailNew: B.tail.size, tailDiff: 0, tailInside: 0 };
  // A tail cell in one world and not the other: on the box's faces (where the
  // old world's neighbour outside the box buried it) or inside.
  for (const [X, Y] of [[A.tail, B.tail], [B.tail, A.tail]]) for (const k of X.keys()) if (!Y.has(k)){ row.tailDiff++; if (!outward(k, n)) row.tailInside++; }
  const keys = new Set([...A.shown.keys(), ...B.shown.keys()]);
  for (const k of keys){
    const a = A.shown.get(k), b = B.shown.get(k), ma = a ? a[0] : 0, mb = b ? b[0] : 0, out = outward(k, n);
    if (ma !== mb){ if ((ma ^ mb) & ~out) row.mask++; else row.edge++; continue; }
    if (a[1] !== b[1]){
      row.colour++;
      const x = attrRGB(a[1]), y = attrRGB(b[1]);
      row.colourMax = Math.max(row.colourMax, ...x.map((v, i) => Math.abs(v - y[i])));
      continue;
    }
    row.equal++;
  }
  return row;
}

/* Occupied cells at lod l under a node at level k (memoized per node): how
   big a comparison would be, before it's made. The box's eight half-box
   nodes are aligned (its corner is on the half-box grid). */
function occupied(store, memo, id, k, l){
  if (id === EMPTY) return 0;
  if (k === l) return 1;
  if (id === FULL) return 8 ** (k - l);
  const key = id * 64 + k - l, hit = memo.get(key);
  if (hit !== undefined) return hit;
  let n = 0;
  for (let o = 0; o < 8; o++) n += occupied(store, memo, store.child(id, o), k - 1, l);
  memo.set(key, n);
  return n;
}
function boxCells(world, corner, side, l){
  const memo = new Map(), h = side / 2, k = Math.log2(h);
  let n = 0;
  for (let o = 0; o < 8; o++){
    const c = [corner[0] + (o & 1) * h, corner[1] + (o >> 1 & 1) * h, corner[2] + (o >> 2) * h];
    let id = world.root;
    for (let j = world.D - 1; j >= k && id !== EMPTY; j--) id = id === FULL ? FULL : world.store.child(id, (c[0] >> j & 1) | (c[1] >> j & 1) << 1 | (c[2] >> j & 1) << 2);
    n += occupied(world.store, memo, id, k, l);
  }
  return n;
}
/* A comparison's size limit: past it the lod is skipped and the table says so
   (the sealed sponge's lods 0–1, whose cavities are millions of cells). */
export const CELLS_MAX = 1.5e6;

const worldOf = (V, D, start) => {
  const store = createStore(), t0 = performance.now(), b = G.buildGrammar(store, V, D, start);
  return { store, root: b.root, D, counts: createCounts(store), situations: b.situations, ms: performance.now() - t0 };
};

export function measure(name, D = D0, { boxes = 3, rules = RULES, quiet = true, only = null } = {}){
  const V = G.validate(G.grammarByName(name)), p = G.grammarStep(V), top = G.diveTop(V, D);
  const old = worldOf(V, D), oldColour = colourOf(G.grammarDesc({ name, D }));
  const side = 2 ** (D - p), lods = Array.from({ length: D - p - 3 }, (_, l) => l).filter(l => l <= 5 && (!only || only.includes(l)));
  const rows = [], picks = [];
  for (let b = 0; b < boxes; b++){
    const eye = solidVoxel(old.store, old.root, D, 1 + 7919 * b), corner = G.diveCorner(D, p, eye);
    const t0 = performance.now(), fixed = G.reroot(V, top, D, corner, p, 'fixed'), tCut = performance.now() - t0;
    const root = G.reroot(V, top, D, corner, p, 'root');
    const neu = worldOf(V, D, fixed.start);
    picks.push({ corner, start: fixed.start.length, frames: fixed.frames.length, cutMs: tCut, buildMs: neu.ms, situations: neu.situations });
    const colours = { fixed: colourOf(G.grammarDesc({ name, D, c: fixed.c, frames: fixed.frames })),
                      root: colourOf(G.grammarDesc({ name, D, c: root.c, frames: root.frames })) };
    for (const rule of rules) for (const l of lods){
      const n = side / 2 ** l, lo = corner.map(v => v / 2 ** l), size = boxCells(old, corner, side, l);
      if (size > CELLS_MAX){ rows.push({ box: b, rule, lod: l, skipped: size }); continue; }
      const A = cellsOf(old, l, lo, n, rule, oldColour), B = cellsOf(neu, l + p, [0, 0, 0], n, rule, colours.fixed);
      const r = compare(A, B, n);
      if (rule === 'any'){ const C = cellsOf(neu, l + p, [0, 0, 0], n, rule, colours.root), c = compare(A, C, n); r.rootColour = c.colour; r.rootColourMax = c.colourMax; }
      rows.push({ box: b, rule, lod: l, ...r });
    }
    if (!quiet) process.stderr.write(`  ${name} box ${b} at ${corner}\n`);
  }
  return { name, D, p, voxels: old.counts.of(old.root), nodes: old.store.size, picks, rows, lods };
}

/* A long dive: re-roots in a row at solid voxels, the state's size and the
   time a re-root takes (cut and build), at the depths the menu offers. */
export function longDive(name, D, steps = 40){
  const V = G.validate(G.grammarByName(name)), p = G.grammarStep(V);
  let d = G.diveTop(V, D), w = worldOf(V, D), startMax = 0, framesMax = 0, sitMax = 0, nodesMax = 0, ms = [];
  for (let i = 0; i < steps; i++){
    const eye = solidVoxel(w.store, w.root, D, 1 + 104729 * i), corner = G.diveCorner(D, p, eye);
    const t0 = performance.now();
    d = G.reroot(V, d, D, corner, p, 'fixed');
    w = worldOf(V, D, d.start);
    ms.push(performance.now() - t0);
    startMax = Math.max(startMax, d.start.length); framesMax = Math.max(framesMax, d.frames.length);
    sitMax = Math.max(sitMax, w.situations); nodesMax = Math.max(nodesMax, w.store.size);
  }
  ms.sort((a, b) => a - b);
  return { name, D, p, steps, startMax, framesMax, sitMax, nodesMax, msMedian: ms[ms.length >> 1], msMax: ms[ms.length - 1], c: d.c };
}

if (MAIN) report();
function report(){
  const t0 = performance.now(), worlds = [];
  for (const n of [...NAMES, 'flake']){
    if (worlds.some(w => w.name === n)) continue;
    process.stderr.write(`${n} at D = ${D0}\n`);
    worlds.push(measure(n, D0, { quiet: false }));
  }
  // The flake's octahedra against its cubes where the bodies are drawn, lods 0 and 1
  // (at D = 10 those are past CELLS_MAX): D = 8, under any.
  const fine = ['flake', 'flakecube'].map(n => { process.stderr.write(`${n} at D = 8, lods 0–1\n`); return measure(n, 8, { rules: ['any'], only: [0, 1] }); });
  const dives = [];
  for (const n of NAMES) for (const D of [12, 16, 20]) if (G.grammarDepths(G.grammarByName(n)).includes(D)) dives.push(longDive(n, D));

  const L = [], say = s => L.push(s), fmt = x => x.toLocaleString('en-US');
  const sum = (rs, k) => rs.reduce((a, r) => a + r[k], 0);
  say('# The dive: results');
  say('');
  say(`Generated by \`node experiments/grammar-dive.mjs\` at D = ${D0}${PRINT ? ' (printed, not written)' : ''}, ${((performance.now() - t0) / 1000).toFixed(0)} s. Don't edit: the readings are in [grammar-findings.md](grammar-findings.md) §11.`);
  say('');
  say('Each world is re-rooted at three boxes, each around a solid voxel picked by a fixed walk, and its lod l (old) is compared with the new world\'s lod l + p over the box, cell for cell, as `expandChunk` makes them with `seams: true`. **Kept ≠** is the cells the rule keeps in one world and not the other (buried ones included). Of the records: **equal**, **edge** (a face mask that differs only on the box\'s own faces, where the old world had a neighbour outside the box), **mask** (any other mask difference, or a record in one world only), **colour** (same mask, another word: the most any channel moved, in six-bit steps). **Tail**: the border tail, old and new, how many cells are in one and not the other, and how many of those are inside the box rather than on its faces. Colour is reroot\'s `fixed`; *root colour* is its `root`, under *any* only.');
  say('');
  say('## The boxes');
  say('');
  say('| world | p | box | corner | start copies | colour frames | cut ms | build ms | situations |');
  say('|---|---:|---:|---|---:|---:|---:|---:|---:|');
  for (const w of worlds) w.picks.forEach((k, b) => say(`| ${w.name} | ${w.p} | ${b} | ${k.corner.join(', ')} | ${k.start} | ${k.frames} | ${k.cutMs.toFixed(2)} | ${k.buildMs.toFixed(1)} | ${fmt(k.situations)} |`));
  say('');
  say('## Old lod l against new lod l + p, the three boxes pooled');
  for (const w of worlds){
    say('');
    say(`### ${w.name} (p = ${w.p})`);
    say('');
    say('| rule | lod | kept | kept ≠ | records | equal | edge | mask | colour (max) | root colour (max) | tail old, new, ≠ (inside) |');
    say('|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|');
    for (const rule of RULES) for (const l of w.lods){
      const rs = w.rows.filter(r => r.rule === rule && r.lod === l);
      if (rs.some(r => r.skipped)){ say(`| ${rule} | ${l} | ${fmt(sum(rs, 'skipped'))} | skipped: more than ${fmt(CELLS_MAX)} cells in a box | | | | | | | |`); continue; }
      const cm = Math.max(...rs.map(r => r.colourMax)), rc = rule === 'any' ? `${fmt(sum(rs, 'rootColour'))} (${Math.max(...rs.map(r => r.rootColourMax))})` : '';
      say(`| ${rule} | ${l} | ${fmt(sum(rs, 'kept'))} | ${fmt(sum(rs, 'keptDiff'))} | ${fmt(sum(rs, 'shown'))} | ${fmt(sum(rs, 'equal'))} | ${fmt(sum(rs, 'edge'))} | ${fmt(sum(rs, 'mask'))} | ${fmt(sum(rs, 'colour'))} (${cm}) | ${rc} | ${fmt(sum(rs, 'tailOld'))}, ${fmt(sum(rs, 'tailNew'))}, ${fmt(sum(rs, 'tailDiff'))} (${fmt(sum(rs, 'tailInside'))}) |`);
    }
  }
  say('');
  say('## The two flakes where their bodies are drawn (D = 8, *any*, lods 0 and 1)');
  say('');
  say('The octahedra\'s 2³ core isn\'t its own coarse image: one level more puts six cores where it was. At D = 10 the lods where that shows are past the size limit, so here at D = 8.');
  say('');
  say('| world | lod | kept | kept ≠ | records | equal | edge | mask | colour (max) |');
  say('|---|---:|---:|---:|---:|---:|---:|---:|---|');
  for (const w of fine) for (const l of w.lods){
    const rs = w.rows.filter(r => r.lod === l);
    say(`| ${w.name} | ${l} | ${fmt(sum(rs, 'kept'))} | ${fmt(sum(rs, 'keptDiff'))} | ${fmt(sum(rs, 'shown'))} | ${fmt(sum(rs, 'equal'))} | ${fmt(sum(rs, 'edge'))} | ${fmt(sum(rs, 'mask'))} | ${fmt(sum(rs, 'colour'))} (${Math.max(...rs.map(r => r.colourMax))}) |`);
  }
  say('');
  say('## Long dives');
  say('');
  say('Forty re-roots in a row, each at a solid voxel of the world before it, colour `fixed`. The time is one re-root: the cut and the build of the new world (no chunks).');
  say('');
  say('| world | D | p | start copies ≤ | colour frames ≤ | situations ≤ | store ≤ | ms, median | ms, most | colour level after |');
  say('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const d of dives) say(`| ${d.name} | ${d.D} | ${d.p} | ${d.startMax} | ${d.framesMax} | ${fmt(d.sitMax)} | ${fmt(d.nodesMax)} | ${d.msMedian.toFixed(1)} | ${d.msMax.toFixed(1)} | ${d.c} |`);
  const text = L.join('\n') + '\n';
  if (PRINT) process.stdout.write(text);
  else { fs.writeFileSync(path.join(ROOT, 'docs', 'grammar-dive-results.md'), text); console.log('wrote docs/grammar-dive-results.md'); }
}
