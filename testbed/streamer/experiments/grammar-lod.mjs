/* Porous worlds at lod: does a grammar fill in as you back off?
   (docs/cyclicworld.md step 3; ifsandwhats.md §5.4's prediction, H8)

     node experiments/grammar-lod.mjs            # D = 10, ~2 min; writes the results doc
     node experiments/grammar-lod.mjs --D=8      # prints only
     node experiments/grammar-lod.mjs --print    # prints only

   Regenerates docs/grammar-lod-results.md. The readings are in
   docs/grammar-findings.md §10.

   §5.4 says "any child occupied" turns a porous set solid as you back off.
   This holds every catalogue grammar of the stream viewer's menu to that,
   at one uniform lod at a time, under every rule chunk-core has: the kept
   cells are expandChunk's own (`cells: true`, buried ones included), so a
   number here is what a job would draw.

   Three measures, the first new, the others the earlier studies':

   - **Silhouette.** For each axis, a coarse column at lod l is the 2^l × 2^l
     fine columns under one cell's footprint, through the whole world: what
     an orthographic view from far away puts in one pixel when a cell is a
     pixel. Its true value is f, the share of those fine columns that hit a
     voxel (an alpha). A binary rule draws d = 0 or 1. *Fill* is Σd / Σf, so
     1.00 is the right amount of ink and more is §5.4's "heavier".
     *Error* is mean |d − f| over the columns the world touches, against the
     *floor*, mean min(f, 1 − f), the best any binary choice per pixel can do.
     *Holes* are lodacne.md's: f = 1 (opaque) with d = 0.
   - **Slab coverage** (coverage-findings.md): the same, but through one
     brick's depth (8 cells) at a time rather than the whole world, coarse
     over fine. It's the near view's measure, and comparable with the
     218-world table there.
   - **Cost**: records (shown cells, what the raster draws) against *any*'s,
     and kept volume (kept cells × 8^l) against the true voxels.

   The fine side never forms a dense grid. A DAG node's projection along an
   axis depends on the node alone, so it's memoized per node and per axis,
   and a level-k node's is its children's OR-ed into quadrants. The slab's
   fine count is a sum of popcounts of level-(l + 3) nodes' projections,
   memoized the same way. So D = 12 costs what its DAG does, not 2^36.

   Checks, which stop the run if they fail:
     - *any* draws a coarse column exactly when f > 0, on every axis and lod
       (its silhouette error is the floor's other side, by construction);
     - at D ≤ 8, the fine projection equals lod 0's cells projected, and the
       slab's fine count equals lod 0's cells' brick-deep segments counted;
     - no rule draws a column where f = 0 (kept cells are occupied ones). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, createCounts, EMPTY, FULL } from '../dag-core.js';
import { expandChunk, CHUNK_LEVELS } from '../chunk-core.js';
import { buildGrammar, grammarByName, GRAMMAR_WORLDS } from '../grammar-core.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE);
const args = process.argv.slice(2), arg = k => { const a = args.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const MAIN = import.meta.url === `file://${process.argv[1]}`;
const D = +(arg('D') || 10), PRINT = args.includes('--print') || D !== 10;
export const RULES = ['any', 'shadow', 'adaptive', 'opacity', 'volume'];
export const lodsOf = D => Array.from({ length: Math.min(6, D - 3) }, (_, i) => i + 1);
const LODS = lodsOf(D);
const NAMES = GRAMMAR_WORLDS.map(w => w.name);

const fmt = (x, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });

/* Projections along axis a of a level-k node: a Uint8Array(4^k), indexed
   u·2^k + v, with axis 0 dropping x (u = y, v = z), 1 dropping y (u = x,
   v = z), 2 dropping z (u = x, v = y), as lod-acne.mjs does. */
const UV = [[1, 2], [0, 2], [0, 1]];
export function projector(store){
  const memo = [new Map(), new Map(), new Map()];
  const full = k => new Uint8Array(1 << 2 * k).fill(1);
  const fulls = [];
  function P(a, id, k){
    if (id === EMPTY) return null;
    if (id === FULL || k === 0) return fulls[k] || (fulls[k] = full(k));
    const m = memo[a], hit = m.get(id);
    if (hit) return hit;
    const s = 1 << k, h = s >> 1, out = new Uint8Array(s * s), [iu, iv] = UV[a];
    for (let o = 0; o < 8; o++){
      const c = P(a, store.child(id, o), k - 1);
      if (!c) continue;
      const off = [o & 1, o >> 1 & 1, o >> 2], u0 = off[iu] * h, v0 = off[iv] * h;
      for (let u = 0; u < h; u++){
        const row = (u0 + u) * s + v0, src = u * h;
        for (let v = 0; v < h; v++) out[row + v] |= c[src + v];
      }
    }
    m.set(id, out);
    return out;
  }
  // Σ over level-b descendants of their projection's popcount, per axis.
  const sums = new Map();
  function slabFine(a, id, k, b){
    if (id === EMPTY) return 0;
    if (k === b){ const p = P(a, id, k); let n = 0; for (let i = 0; i < p.length; i++) n += p[i]; return n; }
    const key = `${a}|${b}|${id}|${k}`, hit = sums.get(key);
    if (hit !== undefined) return hit;
    let n = 0;
    for (let o = 0; o < 8; o++) n += slabFine(a, id === FULL ? FULL : store.child(id, o), k - 1, b);
    sums.set(key, n);
    return n;
  }
  return { P, slabFine };
}

/* One rule at one lod: the coarse silhouette per axis (M × M), the
   brick-deep segments' count, records and kept cells. Chunk by chunk. */
export function coarse(store, root, D, lod, rule, counts){
  const M = 1 << (D - lod), side = Math.max(1, M >> CHUNK_LEVELS), W = Math.min(M, 64), B = W >> 3;
  const C = [0, 1, 2].map(() => new Uint8Array(M * M));
  let slab = 0, records = 0, kept = 0;
  const seg = [0, 1, 2].map(() => new Uint8Array(W * W * B));
  for (let cz = 0; cz < side; cz++) for (let cy = 0; cy < side; cy++) for (let cx = 0; cx < side; cx++){
    const c = expandChunk(store, root, D, { lod, cx, cy, cz }, { lodRule: rule, counts, cells: true });
    if (!c.occupied) continue;
    records += c.count; kept += c.cells.length;
    for (const s of seg) s.fill(0);
    for (const p of c.cells){
      const x = p & 255, y = p >> 8 & 255, z = p >> 16, X = cx * 64 + x, Y = cy * 64 + y, Z = cz * 64 + z;
      C[0][Y * M + Z] = 1; C[1][X * M + Z] = 1; C[2][X * M + Y] = 1;
      seg[0][(y * W + z) * B + (x >> 3)] = 1; seg[1][(x * W + z) * B + (y >> 3)] = 1; seg[2][(x * W + y) * B + (z >> 3)] = 1;
    }
    for (const s of seg) for (let i = 0; i < s.length; i++) slab += s[i];
  }
  return { C, slab, records, kept };
}

/* Coverage as alpha (findings §10, the option a binary rule can't reach):
   if every occupied coarse cell carried its own projected coverage along
   each axis, a_i (its node's projection's popcount over 4^lod, a function
   of the node alone, so the lod-rule rule holds), how close would a
   column's composite come to f? Two ways a raster can composite without
   sorting, both screen-door (a fragment kept where a threshold is under
   a_i):
     max          one dither pattern for every cell, so the cells' holes
                  line up and a column shows max a_i (exact when holes go
                  straight through, as in the frame);
     independent  a pattern per cell (hashed), so a column shows
                  1 − Π(1 − a_i) (exact when cells' holes are unrelated).
   max is never above f, since a union covers at least its largest member
   (checked: it throws otherwise). independent can land on either side:
   above f where the cells' holes line up, below it where their covered
   parts avoid each other. The table says which way each world goes. Fill
   and mean |alpha − f| per touched column. */
export const COMPOSITE_MAX = 1 << 24;
export function composites(store, root, D, lod, P, hits){
  const M = 1 << (D - lod), full = 1 << 2 * lod;
  const mx = [0, 1, 2].map(() => new Float64Array(M * M)), tr = [0, 1, 2].map(() => new Float64Array(M * M).fill(1));
  const alpha = new Map();
  const aOf = id => {
    let a = alpha.get(id);
    if (!a){ a = [0, 1, 2].map(ax => { const p = P(ax, id, lod); let n = 0; for (let i = 0; i < p.length; i++) n += p[i]; return n / full; }); alpha.set(id, a); }
    return a;
  };
  const walk = (id, k, x, y, z) => {
    if (id === EMPTY) return;
    if (k === lod){
      const a = aOf(id), cols = [y * M + z, x * M + z, x * M + y];
      for (let ax = 0; ax < 3; ax++){ const c = cols[ax]; if (a[ax] > mx[ax][c]) mx[ax][c] = a[ax]; tr[ax][c] *= 1 - a[ax]; }
      return;
    }
    const h = 1 << (k - lod - 1);
    for (let o = 0; o < 8; o++) walk(id === FULL ? FULL : store.child(id, o), k - 1, x + (o & 1) * h, y + (o >> 1 & 1) * h, z + (o >> 2) * h);
  };
  walk(root, D, 0, 0, 0);
  let F = 0, sMax = 0, sInd = 0, eMax = 0, eInd = 0, n = 0, under = 0, over = 0;
  for (let ax = 0; ax < 3; ax++) for (let i = 0; i < M * M; i++){
    const h = hits[ax][i];
    if (!h){ if (mx[ax][i]) throw new Error(`lod ${lod}: a cell's alpha in an empty column`); continue; }
    const f = h / full, a = mx[ax][i], b = 1 - tr[ax][i];
    if (a > f + 1e-12) throw new Error(`lod ${lod}: a cell covers more of its column than the column holds`);
    n++; F += f; sMax += a; sInd += b; eMax += f - a; eInd += Math.abs(b - f);
    if (b < f - 1e-12) under++; else if (b > f + 1e-12) over++;
  }
  return { max: sMax / F, ind: sInd / F, errMax: eMax / n, errInd: eInd / n, indUnder: under / n, indOver: over / n };
}

export function measure(name, D, { lods = lodsOf(D), rules = RULES, quiet = !MAIN } = {}){
  const t0 = performance.now();
  const store = createStore(), g = grammarByName(name), { root } = buildGrammar(store, g, D);
  const counts = createCounts(store), voxels = counts.of(root), N = 1 << D;
  const { P, slabFine } = projector(store);
  const fine = [0, 1, 2].map(a => P(a, root, D));
  if (D <= 8){
    const z = coarse(store, root, D, 0, 'any', counts);
    for (let a = 0; a < 3; a++) for (let i = 0; i < N * N; i++)
      if (z.C[a][i] !== fine[a][i]) throw new Error(`${name}: lod 0's cells and the projection disagree (axis ${a}, column ${i})`);
    // At lod 0 a brick is 8 voxels deep: the slab sum at level 3.
    const s0 = [0, 1, 2].reduce((n, a) => n + slabFine(a, root, D, 3), 0);
    if (z.slab !== s0) throw new Error(`${name}: lod 0's brick segments (${z.slab}) aren't the projection's (${s0})`);
  }
  const out = [];
  for (const lod of lods){
    const M = N >> lod, full = 1 << 2 * lod;
    // f per coarse column, as a hit count out of `full`.
    const hits = fine.map(F => {
      const h = new Uint32Array(M * M);
      for (let u = 0; u < N; u++) for (let v = 0; v < N; v++) if (F[u * N + v]) h[(u >> lod) * M + (v >> lod)]++;
      return h;
    });
    let touched = 0, partial = 0, opaque = 0, F = 0, floor = 0;
    for (const h of hits) for (let i = 0; i < M * M; i++){
      if (!h[i]) continue;
      touched++; F += h[i] / full;
      if (h[i] === full) opaque++; else partial++;
      floor += Math.min(h[i], full - h[i]) / full;
    }
    let slabF = 0;
    for (let a = 0; a < 3; a++) slabF += slabFine(a, root, D, lod + 3);
    const rows = {};
    for (const rule of rules){
      const c = coarse(store, root, D, lod, rule, counts);
      let drawn = 0, err = 0, holes = 0;
      for (let a = 0; a < 3; a++) for (let i = 0; i < M * M; i++){
        const h = hits[a][i], d = c.C[a][i];
        if (d && !h) throw new Error(`${name}: lod ${lod}, ${rule} draws an empty column (axis ${a}, ${i})`);
        if (rule === 'any' && d !== (h ? 1 : 0)) throw new Error(`${name}: lod ${lod}, any's silhouette isn't f > 0 (axis ${a}, ${i})`);
        if (!h) continue;
        drawn += d; err += Math.abs(d - h / full);
        if (h === full && !d) holes++;
      }
      rows[rule] = { fill: drawn / F, err: err / touched, holes: opaque ? holes / opaque : 0,
                     slab: c.slab * full / slabF, records: c.records, kept: c.kept, volume: c.kept * 8 ** lod / voxels };
    }
    const comp = !rows.any || rows.any.kept <= COMPOSITE_MAX ? composites(store, root, D, lod, P, hits) : null;
    out.push({ lod, M, touched, partial: partial / touched, alpha: F / touched, floor: floor / touched, rows, comp });
    if (!quiet) process.stderr.write(`  ${name} lod ${lod} (${((performance.now() - t0) / 1000).toFixed(1)} s)\n`);
  }
  return { name, voxels, nodes: store.size, lods: out, seconds: (performance.now() - t0) / 1000 };
}

if (MAIN) report();
function report(){
const worlds = [];
for (const n of NAMES){ process.stderr.write(`${n} at D = ${D}\n`); worlds.push(measure(n, D)); }

// ---- the report ----
const L = [], say = s => L.push(s);
say('# Grammar worlds at lod: results');
say('');
say(`Generated by \`node experiments/grammar-lod.mjs\` at D = ${D}${PRINT ? ' (printed, not written)' : ''}. Don't edit: the readings are in [grammar-findings.md](grammar-findings.md) §10.`);
say('');
say('Every number is one uniform lod over the whole world, kept cells as `expandChunk` keeps them. The three axes are pooled. **Fill** is drawn columns over the true ink Σf through the whole world (1.00 is right, more is §5.4\'s "heavier"). **Error** is mean |d − f| per touched column, beside the **floor**, the best a binary choice per column can do. **Holes** are opaque columns drawn empty. **Slab** is coverage-findings\' slab coverage, one brick deep. **Records** are against *any*\'s at the same lod, **volume** is kept cells × 8^lod over true voxels.');
say('');
say('## The worlds');
say('');
say('| world | voxels | nodes | s |');
say('|---|---:|---:|---:|');
for (const w of worlds) say(`| ${w.name} | ${w.voxels.toExponential(2)} | ${fmt(w.nodes)} | ${w.seconds.toFixed(1)} |`);
say('');
say('## How porous each lod is');
say('');
say('Per touched coarse column: the mean true alpha f, the share that is partial (0 < f < 1), and the binary floor.');
say('');
say(`| lod | ${worlds.map(w => `${w.name}: alpha, partial, floor`).join(' | ')} |`);
say(`|---:|${worlds.map(() => '---').join('|')}|`);
for (const lod of LODS){
  say(`| ${lod} | ${worlds.map(w => { const r = w.lods.find(x => x.lod === lod); return `${r.alpha.toFixed(2)}, ${r.partial.toFixed(2)}, ${r.floor.toFixed(3)}`; }).join(' | ')} |`);
}
for (const w of worlds){
  say('');
  say(`## ${w.name}`);
  say('');
  say('| lod | rule | fill | error (floor) | holes | slab | records ÷ any | volume |');
  say('|---:|---|---:|---:|---:|---:|---:|---:|');
  for (const r of w.lods) for (const rule of RULES){
    const x = r.rows[rule];
    say(`| ${r.lod} | ${rule} | ${x.fill.toFixed(2)} | ${x.err.toFixed(3)} (${r.floor.toFixed(3)}) | ${(100 * x.holes).toFixed(1)}% | ${x.slab.toFixed(2)} | ${(x.records / r.rows.any.records).toFixed(2)} | ${x.volume.toFixed(2)} |`);
  }
}
say('');
say('## Coverage as alpha: a column composited from its cells\' own alphas');
say('');
say('Each occupied cell carries its node\'s projected coverage along each axis, a_i. **max** composites a column as max a_i (one dither pattern for every cell), **ind** as 1 − Π(1 − a_i) (a pattern per cell). Fill as above, and the mean |alpha − f| per touched column (a binary rule\'s floor is in the first table; an alpha\'s is 0). *ind under / over*: the share of columns it puts below or above f. – where the world has more than 2^24 cells at that lod.');
say('');
say(`| lod | ${worlds.map(w => `${w.name}: fill max, ind; error max, ind; ind under / over`).join(' | ')} |`);
say(`|---:|${worlds.map(() => '---').join('|')}|`);
for (const lod of LODS){
  say(`| ${lod} | ${worlds.map(w => { const c = w.lods.find(x => x.lod === lod).comp; return c ? `${c.max.toFixed(2)}, ${c.ind.toFixed(2)}; ${c.errMax.toFixed(3)}, ${c.errInd.toFixed(3)}; ${c.indUnder.toFixed(2)} / ${c.indOver.toFixed(2)}` : '–'; }).join(' | ')} |`);
}
say('');
say('## Records drawn, as a share of lod 0\'s');
say('');
say('What the raster draws at each lod, under the viewer\'s rule (*shadow*) and under *any*, against the lod-0 records of the same world. A lod\'s cell covers 4^lod pixels\' worth of lod 0, so a rule that kept every shown cell\'s worth would sit near 4^−lod.');
say('');
const lod0 = {};
for (const w of worlds){
  const store = createStore(), { root } = buildGrammar(store, grammarByName(w.name), D), counts = createCounts(store);
  lod0[w.name] = w.name === 'sponge56' && D > 10 ? NaN : coarse(store, root, D, 0, 'any', counts).records;
}
say(`| lod | ${worlds.map(w => `${w.name}: shadow, any`).join(' | ')} |`);
say(`|---:|${worlds.map(() => '---').join('|')}|`);
say(`| 0 | ${worlds.map(w => `${fmt(lod0[w.name])} records`).join(' | ')} |`);
for (const lod of LODS){
  say(`| ${lod} | ${worlds.map(w => { const r = w.lods.find(x => x.lod === lod).rows; return `${(r.shadow.records / lod0[w.name]).toExponential(1)}, ${(r.any.records / lod0[w.name]).toExponential(1)}`; }).join(' | ')} |`);
}
const text = L.join('\n') + '\n';
if (PRINT) process.stdout.write(text);
else { fs.writeFileSync(path.join(ROOT, 'docs', 'grammar-lod-results.md'), text); console.log('wrote docs/grammar-lod-results.md'); }
}
