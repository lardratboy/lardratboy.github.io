/* A colour at every grammar level (docs/grammar-findings.md Q17, your answer
   2026-12-08: "let's go with your recommendation", a Node sketch first).

     node experiments/grammar-colour.mjs                         # ~2 min
     node experiments/grammar-colour.mjs --only=frame10 --D=38 --A=0.5 --W0=2 --W1=10 --nopng

   THE PROBLEM. The grammar colour (grammar-core's grammarColour, kind
   'grammar') is the kit's gamut in the frame of the copy of side 2^(D − 2)
   that holds the point: the root's 4³ cells. 16 levels in, everything in view
   is a sliver of one copy's gradient, so it's one colour, whatever D is
   (findings §12). A deep D makes that the common case.

   THE CANDIDATES. Each copy the point is in, from the root down, adds a term:
   the point's place in that copy along an axis, centred (−½ to ½), turned
   with the copy as the current colour's gradient is. A copy whose side is
   2^n contributes A·term, so every level has the same amplitude A, and
   whatever scale you look at, the copies at that scale make A's worth of
   variation. The terms are summed and wrapped, so the colour never saturates
   at a channel's end:
     - `hue`: the sum along one axis turns the hue (HSV, s and v fixed);
     - `gamut`: three sums, one an axis, each a channel through a triangle
       wave (continuous where it wraps), between the kit's 40 and 255.
   The descent stops at copies 2^W cells of the sample's level across
   (`colour(x, y, z, level)`, the fourth argument every field gets): a copy
   smaller than that would change from sample to sample, and the coarse
   cells would be a speckle of colours aliased from the voxels (grammar-log §9
   saw it at c = 6). So the colour of a coarse cell isn't exactly the mean of
   its voxels': a lod change adds the terms of the copies it newly resolves.
   Each term is centred on its copy, so on average it adds nothing; how much
   it adds in one cell is the pop, measured below.

   WHAT IT MEASURES, for frame10 and flakecube at D = 38 (the menu's deepest)
   and each field, at six zooms on a fixed solid voxel deep in the world (the
   same walk as grammar-deep.mjs's): a box of side 2^s round it, s = 38 down
   to 8, drawn from above at 256 pixels a side, so cells of level s − 8,
   coloured by chunk-core's own cellAttr (meanDepth 1, the 6-bit word), shaded
   by depth:
     - spread: the drawn cells' colour, RMS distance from their mean (0–255
       an axis), the variation in the picture. The current field's falls to
       nothing once the box is inside one root cell;
     - pop: each drawn cell's colour against the count-weighted mean of its
       children's one lod finer, mean and 99th percentile of the RGB distance.
       What a chunk shows when it's swapped for its children;
     - µs a sample: the field alone, at the deepest zoom's sample points
       (level 0, the longest descent).
   The pictures are docs/images/grammar-colour-<world>-d<D>.png: a row a
   field (fixed, hue, gamut), the six zooms left to right.

   --page (findings Q20 (b) and Q21 (b), §13.5): the rows are instead the
   fixed colour, this sketch's `gamut` (the box-only search, faded from 2^2:
   what the page built for Q18), and grammar-core's own 'levels' field (the
   octahedral outline) with its fade from 2^2 to 2^10, from 2^4 to 2^10 and
   from 2^4 to 2^12, the page's since Q21 (LEVELS set before the field is
   made, which reads it once). The pictures are then grammar-colour-<world>-d<D>-page.png. Two
   more tables: the grain, each drawn cell against its drawn neighbour to the
   right (RGB distance, mean): the speckle Q21 is about, which spread can't
   tell from a broad gradient; and the field's time a sample over every
   sample the six pictures took (cellAttr's, so coarse cells' children too,
   whose centres can be in air), mean and worst. The µs column above times
   solid voxels only, where a chain always exists. */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encodePng } from './mesh-asset.mjs';
import { createStore, createCounts, applyG, INV, EMPTY, FULL } from '../dag-core.js';
import { cellAttr } from '../chunk-core.js';
import { attrRGB, rgb8 } from '../attr-core.js';
import * as G from '../grammar-core.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), arg = k => { const a = args.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const ONLY = arg('only') ? arg('only').split(',') : ['frame10', 'flakecube'];
const DS = arg('D') ? arg('D').split(',').map(Number) : [38];
const A = arg('A') ? +arg('A') : 0.5, W0 = arg('W0') ? +arg('W0') : 2, W1 = arg('W1') ? +arg('W1') : 10;
const N = 256, LOG_N = 8, PICS = !args.includes('--nopng'), PAGE = args.includes('--page');

/* ---- the candidate field ------------------------------------------------------
   grammarColour's descent (the first copy whose box holds the point, by the
   rule table), carried on past c = D − 2 to the copies 2^W cells of the
   sample's level across, adding each copy's term on the way. */
const LIFT = 40, SPAN = 215;
const tri = x => { const f = x - Math.floor(x); return 1 - Math.abs(2 * f - 1); };
function hsv(h, s, v){
  const f = (n, k = (n + h * 6) % 6) => v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  return [255 * f(5), 255 * f(3), 255 * f(1)];
}
export function levelColour(name, D, look, { a = A, w0 = W0, w1 = W1 } = {}){
  const { V, centres, axiom } = G.oracleParts(G.grammarByName(name), D);
  const GR = 2 ** V.grid, table = V.syms.map(sy => {
    const t = Array.from({ length: GR ** 3 }, () => []);
    sy.rules.forEach((r, i) => {
      const span = 2 ** (V.grid - r.k);
      for (let z = 0; z < span; z++) for (let y = 0; y < span; y++) for (let x = 0; x < span; x++)
        t[r.off[0] + x + GR * (r.off[1] + y + GR * (r.off[2] + z))].push(i);
    });
    return t;
  });
  const acc = [0, 0, 0], cell = v => Math.min(GR - 1, Math.max(0, Math.floor(v)));
  const cands = (si, n, q) => { const h = 2 ** n, k = GR / 2 ** (n + 1); return table[si][cell((q[0] + h) * k) + GR * (cell((q[1] + h) * k) + GR * cell((q[2] + h) * k))]; };
  const into = (si, i, n, q) => { const r = V.syms[si].rules[i], cc = centres[si][i][n]; return [r.sym, n - r.k, applyG([q[0] - cc[0], q[1] - cc[1], q[2] - cc[2]], INV[r.e])]; };
  /* The copies the point is in, root down, to the stop: the first chain in rule
     order whose boxes all hold it (depth first). grammarColour takes the first
     box at each level, which is the same where boxes don't overlap (every
     grammar but the flakes). Where they do, the first box is often a copy the
     point isn't in, and the descent died a few levels on: flakecube at D = 38
     was one colour at every zoom inside the flake (a one-level lookahead didn't
     fix it). No chain reaches the stop only for a point in no copy (a node
     straddling a copy's edge): then the first boxes, as far as they go. */
  let stop = 0, f = 0;
  const term = (si, n, q, sign) => {
    const h = 2 ** n, f = w1 > w0 ? Math.min(1, (n - stop) / (w1 - w0)) : 1;
    for (let c = 0; c < 3; c++) acc[c] += sign * f * q[(c + si) % 3] / (2 * h);
  };
  const chain = (si, n, q) => {
    term(si, n, q, 1);
    if (n < V.E[si] || n - 1 < stop) return true;
    for (const i of cands(si, n, q)){
      const [s2, m, t] = into(si, i, n, q);
      if (m < stop){ return true; }
      if (chain(s2, m, t)) return true;
    }
    term(si, n, q, -1);
    return false;
  };
  const greedy = (si, n, q) => {
    while (n >= stop){
      term(si, n, q, 1);
      if (n < V.E[si]) return;
      const hits = cands(si, n, q);
      if (!hits.length) return;
      [si, n, q] = into(si, hits[0], n, q);
    }
  };
  return (x, y, z, level = 0) => {
    const H = 2 ** D, q = [2 * x - H, 2 * y - H, 2 * z - H];
    acc[0] = acc[1] = acc[2] = 0;
    stop = level + w0;
    if (D >= stop && !chain(axiom, D, q)){ acc[0] = acc[1] = acc[2] = 0; greedy(axiom, D, q); }
    if (look === 'hue'){ const [R, Gr, B] = hsv(((0.35 + a * acc[0]) % 1 + 1) % 1, 0.7, 0.9); return rgb8(R, Gr, B); }
    const g = c => LIFT + SPAN * tri(0.25 + a * acc[c] + 0.13 * c);
    return rgb8(g(0), g(1), g(2));
  };
}

/* A solid voxel's centre by a fixed walk down non-empty children, in float
   arithmetic (grammar-deep.mjs's solidAt, seed 7). */
export function solidAt(st, root, D, seed = 7){
  let id = root, h = seed | 0;
  const v = [0, 0, 0];
  for (let k = D - 1; k >= 0; k--){
    const opts = [];
    for (let o = 0; o < 8; o++) if (id === FULL || st.child(id, o) !== EMPTY) opts.push(o);
    h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) + 0x297a2d39 | 0;
    const o = opts[(h >>> 0) % opts.length];
    v[0] += (o & 1) * 2 ** k; v[1] += (o >> 1 & 1) * 2 ** k; v[2] += (o >> 2) * 2 ** k;
    if (id !== FULL) id = st.child(id, o);
  }
  return v;
}

/* ---- one zoom: the box of side 2^s round P, from above ---------------------------
   Front to back by y, so a column's first cell is its top one; a node whose
   footprint is all drawn is skipped. Exported for row-levels.mjs, which is
   why the run below only happens when this file is the one run. */
export function panel(world, field, P, s){
  const { store, root, D, counts } = world, k = s - LOG_N, cs = 2 ** k, B = 2 ** s;
  const corner = P.map(p => Math.min(2 ** D - B, Math.max(0, Math.floor((p - B / 2) / cs) * cs)));
  const [bx, by, bz] = corner, rgb = new Uint8Array(N * N * 3), drawn = new Uint8Array(N * N), cells = [], plain = new Array(N * N).fill(null);
  const colourOf = (id, l, x, y, z) => attrRGB(cellAttr(store, counts, field, id, l, 1, x, y, z)).map(c => c * 255 / 63);
  const visit = (id, l, x, y, z) => {
    if (id === EMPTY) return;
    const S = 2 ** l;
    if (x >= bx + B || x + S <= bx || y >= by + B || y + S <= by || z >= bz + B || z + S <= bz) return;
    if (l === k){
      const i = (z - bz) / cs * N + (x - bx) / cs;
      if (drawn[i]) return;
      drawn[i] = 1;
      const c = colourOf(id, l, x, y, z), shade = 1 - 0.55 * (by + B - (y + cs)) / B;
      plain[i] = c;
      for (let a = 0; a < 3; a++) rgb[3 * i + a] = Math.round(c[a] * shade);
      cells.push({ id, x, y, z, c });
      return;
    }
    const px0 = Math.max(0, (x - bx) / cs), px1 = Math.min(N, (x + S - bx) / cs), pz0 = Math.max(0, (z - bz) / cs), pz1 = Math.min(N, (z + S - bz) / cs);
    let all = true;
    for (let pz = pz0; pz < pz1 && all; pz++) for (let px = px0; px < px1; px++) if (!drawn[pz * N + px]){ all = false; break; }
    if (all) return;
    const h = S / 2;
    for (const oy of [1, 0]) for (let oz = 0; oz < 2; oz++) for (let ox = 0; ox < 2; ox++){
      const o = ox | oy << 1 | oz << 2;
      visit(id === FULL ? FULL : store.child(id, o), l - 1, x + ox * h, y + oy * h, z + oz * h);
    }
  };
  visit(root, D, 0, 0, 0);
  // Spread: RMS distance from the mean colour.
  const m = [0, 0, 0];
  for (const e of cells) for (let a = 0; a < 3; a++) m[a] += e.c[a] / cells.length;
  const spread = Math.sqrt(cells.reduce((t, e) => t + (e.c[0] - m[0]) ** 2 + (e.c[1] - m[1]) ** 2 + (e.c[2] - m[2]) ** 2, 0) / cells.length);
  // Pop: a cell against the count-weighted mean of its children's colours one lod finer.
  const pops = [];
  if (k > 0) for (const e of cells){
    const h = cs / 2, mean = [0, 0, 0];
    let n = 0;
    for (let o = 0; o < 8; o++){
      const ch = e.id === FULL ? FULL : store.child(e.id, o);
      if (ch === EMPTY) continue;
      const w = counts.of(ch), c = colourOf(ch, k - 1, e.x + (o & 1) * h, e.y + (o >> 1 & 1) * h, e.z + (o >> 2) * h);
      for (let a = 0; a < 3; a++) mean[a] += w * c[a];
      n += w;
    }
    pops.push(Math.hypot(e.c[0] - mean[0] / n, e.c[1] - mean[1] / n, e.c[2] - mean[2] / n));
  }
  pops.sort((a, b) => a - b);
  // Grain: a drawn cell against its drawn neighbour to the right, unshaded.
  let grain = 0, pairs = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x + 1 < N; x++){
    const a = plain[y * N + x], b = plain[y * N + x + 1];
    if (a && b){ grain += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); pairs++; }
  }
  return { rgb, cells, spread, grain: pairs ? grain / pairs : null, popMean: pops.length ? pops.reduce((a, b) => a + b, 0) / pops.length : null, pop99: pops.length ? pops[Math.floor(0.99 * (pops.length - 1))] : null, corner };
}

const fmt = v => v === null ? '–' : v.toFixed(1);
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
function main(){
console.log(`A = ${A} (each level's amplitude), faded in from copies 2^${W0} cells across (none) to 2^${W1} (all), ${N}² pixels a zoom\n`);
for (const name of ONLY) for (const D of DS){
  const store = createStore(), b = G.buildGrammar(store, G.grammarByName(name), D), counts = createCounts(store);
  const world = { store, root: b.root, D, counts }, P = solidAt(store, b.root, D);
  const levels = (from, full) => {
    const was = [G.LEVELS.FROM, G.LEVELS.FULL];
    G.LEVELS.FROM = from; G.LEVELS.FULL = full;
    const f = G.grammarColour(G.grammarDesc({ name, D, look: 'levels' }), rgb8);
    [G.LEVELS.FROM, G.LEVELS.FULL] = was;
    return f;
  };
  const fields = PAGE ? {
    fixed: G.grammarColour({ name, D }, rgb8),
    'gamut (boxes, from 2^2)': levelColour(name, D, 'gamut', { w0: 2 }),
    'levels (outline, 2^2 to 2^10)': levels(2, 10),
    'levels (outline, 2^4 to 2^10)': levels(4, 10),
    'levels (outline, 2^4 to 2^12)': levels(4, 12),
  } : {
    fixed: G.grammarColour({ name, D }, rgb8),
    hue: levelColour(name, D, 'hue'),
    gamut: levelColour(name, D, 'gamut'),
  };
  const zooms = [];
  for (let s = D; s >= 8; s -= 6) zooms.push(s);
  if (zooms[zooms.length - 1] !== 8) zooms.push(8);
  const strip = new Uint8Array(N * zooms.length * N * Object.keys(fields).length * 3), stripW = N * zooms.length;
  console.log(`## ${name}, D = ${D} (${store.size.toLocaleString()} nodes), the point ${P.map(v => v.toExponential(3)).join(', ')}\n`);
  console.log(`| field | ${zooms.map(s => `2^${s}`).join(' | ')} | µs a sample |`);
  console.log(`|---|${zooms.map(() => '---:').join('|')}|---:|`);
  let row = 0;
  const grains = [], times = [];
  for (const [fname, raw] of Object.entries(fields)){
    // Every sample timed, for the mean and the worst (performance.now adds ~0.05 µs).
    let spent = 0, calls = 0, worst = 0;
    const field = PAGE ? (x, y, z, l) => { const t = performance.now(), r = raw(x, y, z, l), dt = performance.now() - t; spent += dt; calls++; if (dt > worst) worst = dt; return r; } : raw;
    const out = [], gr = [];
    let last = null;
    for (const [zi, s] of zooms.entries()){
      const p = panel(world, field, P, s);
      out.push(`${fmt(p.spread)} / ${fmt(p.popMean)}, ${fmt(p.pop99)}`);
      gr.push(fmt(p.grain));
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let a = 0; a < 3; a++)
        strip[3 * ((row * N + y) * stripW + zi * N + x) + a] = p.rgb[3 * (y * N + x) + a];
      last = p;
    }
    // The field alone at the deepest zoom's cells (level 0, the longest descent).
    const pts = last.cells.map(e => [e.x + 0.5, e.y + 0.5, e.z + 0.5]);
    let sink = 0;
    const t0 = performance.now();
    if (PAGE){ grains.push(`| ${fname} | ${gr.join(' | ')} |`); times.push(`| ${fname} | ${calls.toLocaleString()} | ${(1000 * spent / calls).toFixed(2)} | ${(1000 * worst).toFixed(0)} |`); }
    for (let r = 0; r < 5; r++) for (const [x, y, z] of pts) sink ^= raw(x, y, z, 0);
    const us = 1000 * (performance.now() - t0) / (5 * pts.length);
    console.log(`| ${fname} | ${out.join(' | ')} | ${us.toFixed(2)}${sink === 0.5 ? '' : ''} |`);
    row++;
  }
  console.log('\n(each zoom: spread / pop mean, pop 99th percentile; RGB distance, 0–255 an axis)\n');
  if (PAGE){
    console.log(`| grain | ${zooms.map(s => `2^${s}`).join(' | ')} |\n|---|${zooms.map(() => '---:').join('|')}|\n${grains.join('\n')}\n`);
    console.log(`| every sample the pictures took | samples | µs, mean | µs, worst |\n|---|---:|---:|---:|\n${times.join('\n')}\n`);
  }
  const file = join(ROOT, 'docs', 'images', `grammar-colour-${name}-d${D}${PAGE ? '-page' : ''}.png`);
  if (PICS){ writeFileSync(file, encodePng(stripW, N * row, strip)); console.log(`wrote ${file}\n`); }
}
}
