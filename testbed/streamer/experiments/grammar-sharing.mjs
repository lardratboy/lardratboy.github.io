/* How do grammar worlds share in our DAG, and what does a build cost?
   docs/cyclicworld.md, step 1: the measurement, no page.

   Each grammar of grammar-core.js's catalogue is built with the situation
   memo (buildGrammar) at D = 6 … 20, into a fresh store each time, and the
   sketch counts per level what the fractal study counted (fractal-plan §3):
   the octree's mixed nodes (neither empty nor solid, every path counted),
   the DAG's, the Oh classes, and alongside them the memo's situations. Then
   the root's stabilizer, the voxels and the skin (exact, as BigInt: past
   D = 17 a float64 count can't feel a voxel), the build time, and the
   SVDAG byte model of fractal-report.mjs.

   Checks, each one root id against another in one store:
   - the memo against the oracle: fromDense over grammar-core's oracleOf at
     D = 6 … --check (8 by default);
   - the flake against fractal-shapes.mjs's octahedral(D − 2), built top
     down with its distance estimate as the fractal study built it, at
     D = 6 … --cross (10 by default; 12 is ~3 min on one thread);
   - the 56/64 sponge against sol-v4's shells row ·FEV (uniform) through
     fromRadix4, at every even D up to 16 (the testbed's rule stacks hold
     MAXL = 8 radix-4 levels).

   Writes docs/grammar-results.md (generated: never edit it),
   docs/data/grammar.json and docs/images/grammar-worlds.png (each grammar
   at --pic D, a CPU ray cast through its DAG).

   node experiments/grammar-sharing.mjs [--from=6] [--D=20] [--check=8] [--cross=10]
        [--pic=8] [--only=name,name] [--print] [--report]
   --print: the tables to stdout only, nothing written. --report: remake
   docs/grammar-results.md from docs/data/grammar.json, building nothing.
   Build times are reported, so run it on an idle machine. */
import { writeFileSync, readFileSync } from 'node:fs';
import { createStore, createClasses, surfaceOf, OH48, EMPTY, FULL, FIRST_NODE } from '../dag-core.js';
import { GRAMMARS, validate, buildGrammar, oracleOf } from '../grammar-core.js';
import { fractalByName } from './fractal-shapes.mjs';
import { loadTestbed, rowsOf, automatonOf } from './testbed-corpus.mjs';

const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const flag = k => process.argv.includes(`--${k}`);
const SQRT3 = Math.sqrt(3);

/* ---- the cross-check builds ------------------------------------------------- */

// fractal-sharing.mjs's build rule, on one thread: empty where the octahedra's
// distance bound (a true lower bound, fractal-shapes.mjs) beats the cell's
// half-diagonal, voxels by their centres.
export function octahedralRoot(store, D){
  const f = fractalByName('octahedral').make(D), R = 2 ** D, u = 1 / R, c = i => (2 * i + 1 - R) * u;
  return store.fromField(D, (k, x, y, z) => {
    if (k === 0) return f.inside(c(x), c(y), c(z));
    const s = 2 ** k, m = v => (2 * v * s + s - R) * u;
    return f.de(m(x), m(y), m(z)) > (s - 1) * u * SQRT3 ? 0 : -1;
  }).root;
}
// The shells row that keeps face, edge and corner cells, as the stream viewer builds rows.
let core = null;
export function spongeRowRoot(store, D){
  core ??= loadTestbed();
  const row = rowsOf(core).find(r => r.axis === 0 && r.label === '·FEV' && r.depth === 'uniform');
  const a = automatonOf(core, row.cfgFor(D / 2));
  return store.fromRadix4(D / 2, a.start, a.step, a.accept, a.keyOf).root;
}

/* ---- the counts --------------------------------------------------------------
   Over the nodes the root reaches, ids descending (parents first, ids being
   children-first): per level the tree's mixed nodes by path multiplicity, the
   DAG's mixed nodes and their non-empty children (the byte model's
   pointers); the voxels and the skin's voxels exactly, as BigInt. */
export function levels(store, root, D){
  const solidAt = Array.from({ length: D + 1 }, (_, k) => k ? store.solid(k) : FULL);
  const tree = new Array(D + 1).fill(0n), dag = new Array(D + 1).fill(0), kids = new Array(D + 1).fill(0);
  const ids = [], seen = new Set([root]), stack = [root];
  while (stack.length){
    const id = stack.pop();
    if (id < FIRST_NODE) continue;
    ids.push(id);
    if (id === solidAt[store.levelOf(id)]) continue;
    for (let o = 0; o < 8; o++){ const c = store.child(id, o); if (!seen.has(c)){ seen.add(c); stack.push(c); } }
  }
  ids.sort((a, b) => b - a);
  const mult = new Map([[root, 1n]]);
  let voxels = root === FULL ? 1n : 0n;
  for (const id of ids){
    const m = mult.get(id) || 0n, k = store.levelOf(id);
    if (id === solidAt[k]){ voxels += m * 8n ** BigInt(k); continue; }
    tree[k] += m; dag[k]++;
    for (let o = 0; o < 8; o++){
      const c = store.child(id, o);
      if (c === EMPTY) continue;
      kids[k]++;
      if (c === FULL) voxels += m; else mult.set(c, (mult.get(c) || 0n) + m);
    }
  }
  return { tree, dag, kids, voxels, ids: ids.filter(id => id !== solidAt[store.levelOf(id)]) };
}

const sum = a => a.reduce((s, x) => s + x, 0);
/* fractal-report.mjs's SVDAG model: 8-byte 4³ leaves, a 4-byte header and a
   4-byte pointer a non-empty child above. */
export const svdagBytes = r => 8 * (r.dag[2] || 0) + sum(r.dag.slice(3).map((n, i) => 4 * (n + r.kids[i + 3])));

/* Build time: the median of five builds, each into a fresh store (the first
   pays the JIT, so it's dropped from the five). */
export function timeBuild(V, D){
  const t = [];
  for (let i = 0; i < 6; i++){ const s = createStore(), t0 = performance.now(); buildGrammar(s, V, D); t.push(performance.now() - t0); }
  return t.slice(1).sort((a, b) => a - b)[2];
}

/* ---- a picture -----------------------------------------------------------------
   fractal-sharing.mjs's CPU ray cast, copied rather than imported (that file
   runs as a script when loaded): find the node holding the point, skip an
   empty one to its far side, stop at a solid one, shade by a normal from the
   neighbouring pixels' hits. z is up. */
export function render(store, root, D, W){
  const R = 2 ** D, img = new Uint8Array(3 * W * W).fill(24), hitT = new Float64Array(W * W).fill(Infinity);
  const az = 0.65, el = 0.42, f = [-Math.cos(el) * Math.sin(az), -Math.cos(el) * Math.cos(az), -Math.sin(el)];
  const rt = [Math.cos(az), -Math.sin(az), 0];
  const up = [rt[1] * f[2] - rt[2] * f[1], rt[2] * f[0] - rt[0] * f[2], rt[0] * f[1] - rt[1] * f[0]];
  const ctr = R / 2, eye = [ctr - f[0] * 2 * R, ctr - f[1] * 2 * R, ctr - f[2] * 2 * R], half = 0.95 * R;
  const solid = Array.from({ length: D + 1 }, (_, k) => k ? store.solid(k) : FULL);
  const origin = (px, py) => {
    const uu = (2 * (px + 0.5) / W - 1) * half, vv = (1 - 2 * (py + 0.5) / W) * half;
    return [0, 1, 2].map(a => eye[a] + uu * rt[a] + vv * up[a]);
  };
  for (let py = 0; py < W; py++) for (let px = 0; px < W; px++){
    const o = origin(px, py);
    let t0 = 0, t1 = Infinity;
    for (let a = 0; a < 3; a++){
      const ta = -o[a] / f[a], tb = (R - o[a]) / f[a];
      t0 = Math.max(t0, Math.min(ta, tb)); t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (t0 >= t1) continue;
    let t = t0;
    for (let guard = 0; guard < 8 * R && t < t1; guard++){
      const p = [0, 1, 2].map(a => Math.min(R - 1, Math.max(0, Math.floor(o[a] + f[a] * (t + 1e-7)))));
      let id = root, k = D;
      while (k > 0 && id !== EMPTY && id !== solid[k]){
        k--;
        id = store.child(id, ((p[0] >> k) & 1) | (((p[1] >> k) & 1) << 1) | (((p[2] >> k) & 1) << 2));
      }
      if (id !== EMPTY){ hitT[py * W + px] = t; break; }
      const s = 2 ** k;
      let tn = Infinity;
      for (let a = 0; a < 3; a++){
        const lo = Math.floor(p[a] / s) * s, ta = ((f[a] > 0 ? lo + s : lo) - o[a]) / f[a];
        if (ta < tn) tn = ta;
      }
      t = tn;
    }
  }
  const light = [0.45, 0.3, 0.84], P = (px, py) => { const o = origin(px, py), t = hitT[py * W + px]; return o.map((x, a) => x + f[a] * t); };
  const ok = (px, py) => px >= 0 && py >= 0 && px < W && py < W && Number.isFinite(hitT[py * W + px]);
  for (let py = 0; py < W; py++) for (let px = 0; px < W; px++){
    if (!ok(px, py)) continue;
    const c = P(px, py), t = hitT[py * W + px];
    const near = (dx, dy) => ok(px + dx, py + dy) && Math.abs(hitT[(py + dy) * W + px + dx] - t) < 0.02 * R;
    const sx = near(1, 0) ? 1 : near(-1, 0) ? -1 : 0, sy = near(0, 1) ? 1 : near(0, -1) ? -1 : 0;
    let n = [-f[0], -f[1], -f[2]];
    if (sx && sy){
      const a = P(px + sx, py).map((v, i) => (v - c[i]) * sx), b = P(px, py + sy).map((v, i) => (v - c[i]) * sy);
      const m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = Math.hypot(...m);
      if (len > 0){ n = m.map(v => v / len); if (n[0] * f[0] + n[1] * f[1] + n[2] * f[2] > 0) n = n.map(v => -v); }
    }
    const lam = 0.25 + 0.75 * Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
    const fog = Math.min(1, Math.max(0, (t - 1.2 * R) / (1.6 * R)));
    const base = [215 - 60 * fog, 190 - 40 * fog, 150 + 30 * fog];
    img.set(base.map(x => Math.round(lam * x)), 3 * (py * W + px));
  }
  return img;
}

/* ---- the report ------------------------------------------------------------------ */
const big = x => { x = Number(x); return x >= 1e6 ? x.toExponential(2).replace('e+', 'e') : Math.round(x).toLocaleString('en-US'); };
const fx = (x, d = 2) => Number.isFinite(x) ? x.toFixed(d) : '–';
const ms = x => x < 10 ? x.toFixed(2) : x.toFixed(1);

function report(out){
  const L = [], p = s => L.push(s);
  p('# Grammar worlds in the DAG: results');
  p('');
  p(`*Generated by \`node experiments/grammar-sharing.mjs --from=${out.Dmin} --D=${out.Dmax} --check=${out.Dcheck} --cross=${out.Dcross} --pic=${out.Dpic}\` in ${(out.totalMs / 1000).toFixed(0)} s. Never edit it: the readings are in [grammar-findings.md](grammar-findings.md) and the plan in [cyclicworld.md](cyclicworld.md).*`);
  p('');
  p('"Mixed" nodes are neither empty nor solid. A solid subtree is one node a level, shared by everything, and isn\'t counted in **DAG**; **store** is every node the build interned (solid ones included, the census\'s and the skin\'s not). **situations** is the memo\'s size, the (level, situation) pairs the build met: the bound hash-consing meets or beats. **tree** is the octree\'s mixed nodes (every path counted), **Oh** the classes under the 48 Oh labels. **voxels** and **skin** are exact. **bytes** is the SVDAG model (8-byte 4³ leaves, a 4-byte header and 4-byte pointers above). **build** is the median of five builds into a fresh store.');
  p('');
  if (out.Dpic){
    p(`![each grammar at D = ${out.Dpic}, ray cast through its DAG](images/grammar-worlds.png)`);
    p('');
    p(`*Each grammar at D = ${out.Dpic} in catalogue order (${out.grammars.map(g => g.name).join(', ')}), ray cast through its DAG, z up.*`);
    p('');
  }
  p('## The catalogue');
  p('');
  p('| grammar | rules | \\|G\\| argued | cross-check | what |');
  p('|---|---|---|---|---|');
  for (const g of out.grammars) p(`| ${g.name} | ${g.rules} | ${g.sym} | ${g.cross} | ${g.note} |`);
  p('');
  p('## The checks');
  p('');
  p('| grammar | check | D | same root id? | ms |');
  p('|---|---|---|---|---|');
  for (const g of out.grammars) for (const c of g.checks)
    p(`| ${g.name} | ${c.what} | ${c.D} | ${c.same ? 'yes' : '**NO**'} | ${ms(c.ms)} |`);
  p('');
  p('## Growth with depth');
  p('');
  for (const g of out.grammars){
    p(`### ${g.name}`);
    p('');
    p('| D | build | store | DAG | +DAG | situations | +sit | Oh | DAG ÷ Oh | root stab | voxels | skin | tree ÷ DAG | bytes |');
    p('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    g.runs.forEach((r, i) => {
      const prev = g.runs[i - 1], dag = sum(r.dag), cls = sum(r.classes), tree = r.tree.reduce((a, b) => a + Number(b), 0);
      p(`| ${r.D} | ${ms(r.ms)} ms | ${big(r.store)} | ${big(dag)} | ${prev ? '+' + (dag - sum(prev.dag)) : '–'} | ${big(r.situations)} | ${prev ? '+' + (r.situations - prev.situations) : '–'} | ${big(cls)} | ${fx(dag / cls)} | ${r.stab} | ${big(r.voxels)} | ${big(r.skin)} | ${fx(tree / dag)} | ${big(r.bytes)} |`);
    });
    p('');
  }
  p('## By level, at the deepest D');
  p('');
  p('Level k is a node 2^k voxels on a side. **situations** are the memo\'s at that level; **copies** the most copies one of them lists.');
  p('');
  for (const g of out.grammars){
    const r = g.runs[g.runs.length - 1];
    p(`### ${g.name}, D = ${r.D}`);
    p('');
    p('| level | side | tree | DAG | situations | most copies | Oh | DAG ÷ Oh |');
    p('|---|---|---|---|---|---|---|---|');
    for (let k = r.D; k >= 0; k--){
      if (!r.dag[k] && !r.sitLevel[k]) continue;
      p(`| ${k} | ${big(2 ** k)} | ${big(r.tree[k])} | ${r.dag[k]} | ${r.sitLevel[k]} | ${r.maxCopies[k]} | ${r.classes[k]} | ${fx(r.dag[k] / r.classes[k])} |`);
    }
    p('');
  }
  const tw = out.grammars.find(g => g.name === 'twist'), t0 = out.grammars.find(g => g.name === 'twist0');
  if (tw && t0){
    p('## The twist against its control');
    p('');
    p('Per D: the twisting lattice\'s DAG and Oh classes over the untwisted path\'s (twist0), the same rules without their turns.');
    p('');
    p('| D | twist DAG | twist0 DAG | ratio | twist Oh | twist0 Oh | ratio |');
    p('|---|---|---|---|---|---|---|');
    for (const r of tw.runs){
      const c = t0.runs.find(x => x.D === r.D);
      if (!c) continue;
      p(`| ${r.D} | ${sum(r.dag)} | ${sum(c.dag)} | ${fx(sum(r.dag) / sum(c.dag))} | ${sum(r.classes)} | ${sum(c.classes)} | ${fx(sum(r.classes) / sum(c.classes))} |`);
    }
    p('');
  }
  return L.join('\n') + '\n';
}

/* ---- the run ---------------------------------------------------------------------- */
if (flag('report')){
  const out = JSON.parse(readFileSync(new URL('../docs/data/grammar.json', import.meta.url), 'utf8'));
  writeFileSync(new URL('../docs/grammar-results.md', import.meta.url), report(out));
  console.log('wrote docs/grammar-results.md from docs/data/grammar.json');
} else if (import.meta.url === `file://${process.argv[1]}`){
  const Dmin = +(arg('from') || 6), Dmax = +(arg('D') || 20), Dcheck = +(arg('check') || 8), Dcross = +(arg('cross') || 10), Dpic = +(arg('pic') || 8);
  const only = arg('only')?.split(','), print = flag('print');
  const out = { Dmin, Dmax, Dcheck, Dcross, Dpic, grammars: [] }, tiles = [];
  const t00 = performance.now();
  for (const g of GRAMMARS.filter(g => !only || only.includes(g.name))){
    const V = validate(g);
    const rec = { name: g.name, note: g.note, sym: g.sym, cross: g.cross, rules: V.syms.reduce((a, s) => a + s.rules.length, 0), checks: [], runs: [] };
    // The memo against the oracle.
    for (let D = Dmin; D <= Dcheck; D++){
      const s = createStore(), R = 2 ** D, occ = new Uint8Array(R ** 3), O = oracleOf(V, D), t0 = performance.now();
      for (let z = 0, i = 0; z < R; z++) for (let y = 0; y < R; y++) for (let x = 0; x < R; x++, i++) occ[i] = O(x, y, z);
      const a = s.fromDense(occ, R).root, b = buildGrammar(s, V, D).root;
      rec.checks.push({ what: 'memo = fromDense(oracle)', D, same: a === b, ms: performance.now() - t0 });
      console.log(`${g.name.padEnd(9)} oracle D=${D}: ${a === b ? 'same' : 'DIFFERENT'}`);
    }
    // The independent builds.
    if (g.name === 'flake') for (let D = Dmin; D <= Dcross; D++){
      const s = createStore(), t0 = performance.now(), a = octahedralRoot(s, D), b = buildGrammar(s, V, D).root;
      rec.checks.push({ what: "fractal-shapes' octahedral(D − 2)", D, same: a === b, ms: performance.now() - t0 });
      console.log(`${g.name.padEnd(9)} octahedral D=${D}: ${a === b ? 'same' : 'DIFFERENT'}`);
    }
    // sol-v4's rule stacks hold MAXL = 8 levels, so a row stops at L = 8:
    // past D = 16 its fromRadix4 build is EMPTY, and there's nothing to hold.
    core ??= loadTestbed();
    if (g.name === 'sponge56') for (let D = Dmin + (Dmin & 1); D <= Math.min(Dmax, 2 * core.MAXL); D += 2){
      const s = createStore(), t0 = performance.now(), a = spongeRowRoot(s, D), b = buildGrammar(s, V, D).root;
      rec.checks.push({ what: 'row ·FEV (uniform), fromRadix4', D, same: a === b, ms: performance.now() - t0 });
      console.log(`${g.name.padEnd(9)} row D=${D}: ${a === b ? 'same' : 'DIFFERENT'}`);
    }
    for (let D = Dmin; D <= Dmax; D++){
      const store = createStore(), b = buildGrammar(store, V, D), interned = store.size;
      const Lv = levels(store, b.root, D), C = createClasses(store, OH48);
      const classes = new Array(D + 1).fill(0), per = Array.from({ length: D + 1 }, () => new Set());
      for (const id of Lv.ids) per[store.levelOf(id)].add(C.cls(id));
      per.forEach((s, k) => { classes[k] = s.size; });
      const skinRoot = surfaceOf(store, b.root, D), skin = levels(store, skinRoot, D).voxels;
      const run = { D, ms: timeBuild(V, D), store: interned, situations: b.situations, sitLevel: b.perLevel, maxCopies: b.maxCopies,
        dag: Lv.dag, kids: Lv.kids, tree: Lv.tree.map(String), classes, stab: b.root >= FIRST_NODE ? C.stabOfNode(b.root) : null,
        voxels: String(Lv.voxels), skin: String(skin) };
      run.bytes = svdagBytes(run);
      rec.runs.push(run);
      console.log(`${g.name.padEnd(9)} D=${String(D).padStart(2)}  ${ms(run.ms).padStart(6)} ms  store ${String(run.store).padStart(5)}  DAG ${String(sum(run.dag)).padStart(5)}  sit ${String(run.situations).padStart(5)}  Oh ${String(sum(classes)).padStart(4)}  stab ${run.stab}  voxels ${big(Lv.voxels)}  skin ${big(skin)}`);
      if (D === Dpic && !print) tiles.push(render(store, b.root, D, 240));
    }
    out.grammars.push(rec);
  }
  out.totalMs = performance.now() - t00;
  if (print) console.log(report(out));
  else {
    writeFileSync(new URL('../docs/data/grammar.json', import.meta.url), JSON.stringify(out, null, 1));
    writeFileSync(new URL('../docs/grammar-results.md', import.meta.url), report(out));
    if (tiles.length){
      const { png } = await import('./dataprism.mjs');
      const W = 240, COLS = Math.min(4, tiles.length), rows = Math.ceil(tiles.length / COLS), img = new Uint8Array(3 * COLS * W * rows * W).fill(24);
      tiles.forEach((t, n) => { for (let y = 0; y < W; y++) img.set(t.subarray(3 * W * y, 3 * W * (y + 1)), 3 * (((n / COLS | 0) * W + y) * COLS * W + (n % COLS) * W)); });
      writeFileSync(new URL('../docs/images/grammar-worlds.png', import.meta.url), png(COLS * W, rows * W, img));
    }
    console.log('wrote docs/grammar-results.md, docs/data/grammar.json, docs/images/grammar-worlds.png');
  }
}
