/* How do fractals share in our DAG, at depth? docs/fractal-plan.md, step 1.

   Each fractal of fractal-shapes.mjs is built as a hash-consed DAG at
   D = 6 … Dmax, top down (dag-core's fromField): a cell its shape proves
   empty (or, for the sponge, decides exactly) is one id, everything else is
   split down to voxels. Then, per level: the tree's mixed nodes (neither
   empty nor solid), the DAG's, the Oh classes, and the skin.

   The build runs in worker threads. The main thread classifies the top
   cells down to the job level (D − 4, a 16³ grid of jobs), hands the
   undecided ones out one at a time, and each worker builds its cell into a
   store of its own and posts back only the nodes it added (keysFrom). The
   main thread interns them children first through a map per worker (the
   way dag-core's importKeys does a whole snapshot), so its store is the
   one DAG of the shape: equal subtrees from two workers get one id.

   Checks: at --check D (9 by default) each shape is built twice into one
   store, once with its shortcuts and once by brute force (every voxel's
   centre asked), and the two roots must be the same id. Equal ids are
   equal voxel sets (fromField's note), so a distance estimate that called
   a cell empty with a voxel in it fails here.

   Writes docs/fractal-results.md (generated: never edit it),
   docs/data/fractal.json and docs/images/fractal-shapes.png (each shape at
   --pic D, a CPU ray cast through its DAG).

   Each shape goes as deep as its `deep` (fractal-shapes.mjs), the depth
   its build fits in a few minutes at; --D caps them all.

   node experiments/fractal-sharing.mjs [--D=cap] [--from=6] [--check=9] [--pic=10]
        [--only=name,name] [--kappa=1] [--workers=N] [--no-classes] [--print] [--report]
   --print: the tables to stdout only, nothing written. --report: remake
   docs/fractal-results.md from docs/data/fractal.json, building nothing. */
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { createStore, createClasses, surfaceOf, OH48, EMPTY, FULL, FIRST_NODE } from '../dag-core.js';
import { FRACTALS, fractalByName } from './fractal-shapes.mjs';

const SQRT3 = Math.sqrt(3);

/* The cell test, shared by the workers and the main thread's top levels.
   (x, y, z) are node coordinates at level k; its voxel centres run from
   c(x·2^k) to c((x+1)·2^k − 1). Counts the inside() and de() calls in
   `work`, the evaluations a build pays. */
function classifier(shape, D, brute, kappa, work){
  const f = shape.make(D), R = 2 ** D, u = shape.b / R, c = i => (2 * i + 1 - R) * u;
  return (k, x, y, z) => {
    if (k === 0){ work.inside++; return f.inside(c(x), c(y), c(z)); }
    if (brute) return -1;
    const s = 2 ** k, x0 = x * s, y0 = y * s, z0 = z * s;
    if (f.box) return f.box(c(x0), c(y0), c(z0), c(x0 + s - 1), c(y0 + s - 1), c(z0 + s - 1));
    work.de++;
    const m = v => (2 * v + s - R) * u;
    return f.de(m(x0), m(y0), m(z0)) > kappa * (s - 1) * u * SQRT3 ? 0 : -1;
  };
}

/* ---- the worker -------------------------------------------------------------
   fromField's recursion, with the bottom level done eight voxels at a time:
   once the cell test leaves a 2³ cell undecided, its eight centres are asked
   straight from a table of coordinates, and a cell of all eight in or all
   out never reaches the hash table (solid(1) is the id interning eight FULLs
   would give). It halves a bulb's build; the voxels are the same, since
   both builders ask exactly the centres the cell test leaves open. */
if (!isMainThread){
  let store = null, cell = null, work = null, J = 0, inside = null, C = null, bufs = null, leaf = new Uint32Array(8);
  parentPort.on('message', msg => {
    if (msg.task){
      const { name, D, brute, kappa, jobLevel } = msg.task, shape = fractalByName(name), R = 2 ** D;
      store = createStore(); work = { inside: 0, de: 0 }; J = jobLevel;
      cell = classifier(shape, D, brute, kappa, work);
      inside = shape.make(D).inside;
      C = Float64Array.from({ length: R }, (_, i) => (2 * i + 1 - R) * (shape.b / R));
      bufs = Array.from({ length: J + 1 }, () => new Uint32Array(8));
      return;
    }
    const [jx, jy, jz] = msg.job, from = store.maxId + 1, w0 = work.inside, d0 = work.de;
    const S1 = store.solid(1);
    const rec = (k, x, y, z) => {
      if (k === 0){ work.inside++; return inside(C[x], C[y], C[z]) ? FULL : EMPTY; }
      const v = cell(k, x, y, z);
      if (v === 0) return EMPTY;
      if (v === 1) return store.solid(k);
      if (k === 1){
        const x0 = 2 * x, y0 = 2 * y, z0 = 2 * z;
        let m = 0;
        for (let o = 0; o < 8; o++) if (inside(C[x0 + (o & 1)], C[y0 + (o >> 1 & 1)], C[z0 + (o >> 2)])){ leaf[o] = FULL; m++; } else leaf[o] = EMPTY;
        work.inside += 8;
        return m === 0 ? EMPTY : m === 8 ? S1 : store.intern(1, leaf);
      }
      const ch = bufs[k];
      for (let o = 0; o < 8; o++) ch[o] = rec(k - 1, 2 * x + (o & 1), 2 * y + (o >> 1 & 1), 2 * z + (o >> 2));
      return store.intern(k, ch);
    };
    const root = rec(J, jx, jy, jz);
    const keys = store.keysFrom(from);
    parentPort.postMessage({ job: msg.job, root, from, keys, inside: work.inside - w0, de: work.de - d0 }, [keys.buffer]);
  });
}

/* ---- the main thread -------------------------------------------------------- */
const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const flag = k => process.argv.includes(`--${k}`);

function pool(n){
  const ws = Array.from({ length: n }, () => new Worker(new URL(import.meta.url)));
  return {
    ws,
    close: () => Promise.all(ws.map(w => w.terminate())),
  };
}

/* Build one shape at one D into `store` (shared, so a check can build twice
   and compare ids). Returns the root and what it cost. */
async function build(P, store, shape, D, { brute = false, kappa = 1 } = {}){
  const t0 = performance.now(), J = Math.max(0, D - 4), work = { inside: 0, de: 0 };
  const cell = classifier(shape, D, brute, kappa, work);
  // Pass 1: the undecided cells at the job level, in Morton-ish order.
  const jobs = [];
  const walk = (k, x, y, z) => {
    if (cell(k, x, y, z) !== -1) return;
    if (k === J){ jobs.push([x, y, z]); return; }
    for (let o = 0; o < 8; o++) walk(k - 1, 2 * x + (o & 1), 2 * y + (o >> 1 & 1), 2 * z + (o >> 2));
  };
  walk(D, 0, 0, 0);
  // Pass 2: the jobs, one at a time to whichever worker is free.
  const results = new Map(), maps = P.ws.map(() => new Uint32Array(1 << 16));
  const task = { name: shape.name, D, brute, kappa, jobLevel: J };
  for (const w of P.ws) w.postMessage({ task });
  const ch = new Uint32Array(8);
  await new Promise((resolve, reject) => {
    let next = 0, done = 0;
    if (!jobs.length) return resolve();
    P.ws.forEach((w, wi) => {
      const give = () => { if (next < jobs.length) w.postMessage({ job: jobs[next++] }); };
      w.removeAllListeners('message'); w.removeAllListeners('error');
      w.on('error', reject);
      w.on('message', ({ job, root, from, keys, inside, de }) => {
        let map = maps[wi];
        const n = keys.length / 9, top = from + n;
        if (top > map.length){ let len = map.length; while (len < top) len *= 2; const m2 = new Uint32Array(len); m2.set(map); maps[wi] = map = m2; }
        map[EMPTY] = EMPTY; map[FULL] = FULL;
        for (let i = 0; i < n; i++){
          for (let o = 0; o < 8; o++) ch[o] = map[keys[9 * i + 1 + o]];
          map[from + i] = store.intern(keys[9 * i], ch);
        }
        results.set(job.join(','), map[root]);
        work.inside += inside; work.de += de;
        if (++done === jobs.length) resolve(); else give();
      });
      give();
    });
  });
  // Pass 3: the top levels, over the jobs' roots.
  const bufs = Array.from({ length: D + 1 }, () => new Uint32Array(8));
  const top = (k, x, y, z) => {
    const v = cell(k, x, y, z);
    if (v === 0) return EMPTY;
    if (v === 1) return store.solid(k);
    if (k === J) return results.get(`${x},${y},${z}`);
    const b = bufs[k];
    for (let o = 0; o < 8; o++) b[o] = top(k - 1, 2 * x + (o & 1), 2 * y + (o >> 1 & 1), 2 * z + (o >> 2));
    return store.intern(k, b);
  };
  const root = top(D, 0, 0, 0);
  return { root, ms: performance.now() - t0, jobs: jobs.length, inside: work.inside, de: work.de };
}

/* Per level, over the nodes reachable from root: the tree's mixed nodes
   (path multiplicity, neither EMPTY nor solid), the DAG's mixed nodes, and
   their non-empty children (the SVDAG byte model's pointers); and the
   solid voxels, each solid node's 8^k, and those in solid nodes of 16³ or
   more (`deepSolid`: the voxels a cheap "all in" proof would never ask,
   which the escape-time shapes have none of). Ids descend, so parents come before
   children (children-first interning). Typed arrays by id, not a Map: a
   D = 12 bulb reaches millions of ids. */
function levels(store, root, D){
  const solidAt = Array.from({ length: D + 1 }, (_, k) => k ? store.solid(k) : FULL);
  const tree = new Float64Array(D + 1), dag = new Float64Array(D + 1), kids = new Float64Array(D + 1);
  let voxels = 0, deepSolid = 0;
  const out = ids => ({ tree, dag, kids, voxels, deepSolid, ids });
  if (root < FIRST_NODE){ voxels = root === FULL ? 1 : 0; return out(new Int32Array(0)); }
  const top = store.maxId + 1, mark = new Uint8Array(top), mult = new Float64Array(top), stack = [root];
  mark[root] = 1;
  let n = 0;
  while (stack.length){
    const id = stack.pop(); n++;
    if (id === solidAt[store.levelOf(id)]) continue;
    for (let o = 0; o < 8; o++){
      const c = store.child(id, o);
      if (c >= FIRST_NODE && !mark[c]){ mark[c] = 1; stack.push(c); }
    }
  }
  const ids = new Int32Array(n);
  for (let id = top - 1, i = 0; id >= FIRST_NODE; id--) if (mark[id]) ids[i++] = id;
  mult[root] = 1;
  for (const id of ids){
    const m = mult[id], k = store.levelOf(id);
    if (id === solidAt[k]){ voxels += m * 8 ** k; if (k >= 4) deepSolid += m * 8 ** k; continue; }
    tree[k] += m; dag[k] += 1;
    for (let o = 0; o < 8; o++){
      const c = store.child(id, o);
      if (c === EMPTY) continue;
      kids[k]++;
      if (c === FULL) voxels += m; else mult[c] += m;
    }
  }
  return out(ids);
}

/* A CPU ray cast through the DAG: from the eye, find the node holding the
   point; an empty node is skipped to its far side; a solid one is a hit.
   Shaded by a normal from the neighbouring pixels' hit points, not by the
   voxel face: at 240 pixels for 1024 voxels the face a pixel lands on
   flickers between x, y and z at voxel scale, and every surface came out
   as speckle (the first pictures). z is up. */
function render(store, root, D, W){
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
      // Leave the empty level-k node through its nearest far face.
      const s = 2 ** k;
      let tn = Infinity;
      for (let a = 0; a < 3; a++){
        const lo = Math.floor(p[a] / s) * s, ta = ((f[a] > 0 ? lo + s : lo) - o[a]) / f[a];
        if (ta < tn) tn = ta;
      }
      t = tn;
    }
  }
  // The normal: the cross product of the hit point's steps to its right and
  // lower neighbours (or left and upper, at an edge or a silhouette).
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

if (isMainThread && flag('report')){
  const { readFileSync } = await import('node:fs'), { report } = await import('./fractal-report.mjs');
  const out = JSON.parse(readFileSync(new URL('../docs/data/fractal.json', import.meta.url), 'utf8'));
  writeFileSync(new URL('../docs/fractal-results.md', import.meta.url), report(out));
  console.log('wrote docs/fractal-results.md from docs/data/fractal.json');
} else if (isMainThread){
  const Dcap = arg('D') ? +arg('D') : Infinity, Dmin = +(arg('from') || 6), Dcheck = +(arg('check') || 9), Dpic = +(arg('pic') || 10);
  const kappa = +(arg('kappa') || 1), print = flag('print'), classes = !flag('no-classes');
  const only = arg('only')?.split(','), shapes = FRACTALS.filter(s => !only || only.includes(s.name));
  const P = pool(+(arg('workers') || Math.max(1, availableParallelism() - 1)));
  const out = { kappa, Dmin, Dcap: Number.isFinite(Dcap) ? Dcap : null, Dcheck, Dpic, shapes: [] }, tiles = [];
  const t00 = performance.now();

  for (const shape of shapes){
    const rec = { name: shape.name, note: shape.note, sym: shape.sym, b: shape.b, runs: [] };
    // The check: shortcuts against brute force, one store, one id.
    if (Dcheck){
      const st = createStore();
      const a = await build(P, st, shape, Dcheck, { kappa }), b = await build(P, st, shape, Dcheck, { brute: true });
      rec.check = { D: Dcheck, same: a.root === b.root, fastMs: a.ms, bruteMs: b.ms, fastInside: a.inside, bruteInside: b.inside };
      console.log(`${shape.name.padEnd(12)} check D=${Dcheck}: ${a.root === b.root ? 'same DAG' : 'DIFFERENT'} (shortcuts ${(a.ms / 1000).toFixed(1)} s, ${a.inside.toLocaleString()} voxels asked; brute ${(b.ms / 1000).toFixed(1)} s)`);
    }
    const Dmax = Math.min(Dcap, shape.deep);
    rec.Dmax = Dmax;
    for (let D = Dmin; D <= Dmax; D++){
      const store = createStore(), r = await build(P, store, shape, D, { kappa });
      const t1 = performance.now(), L = levels(store, r.root, D);
      const voxels = L.voxels, skin = levels(store, surfaceOf(store, r.root, D), D).voxels;
      const tSkin = performance.now() - t1;
      let cls = null, stab = null, tCls = 0;
      if (classes){
        const t2 = performance.now(), C = createClasses(store, OH48);
        const per = Array.from({ length: D + 1 }, () => new Set());
        for (const id of L.ids){ const k = store.levelOf(id); if (id !== store.solid(k)) per[k].add(C.cls(id)); }
        cls = per.map(s => s.size); stab = r.root >= FIRST_NODE ? C.stabOfNode(r.root) : null;
        tCls = performance.now() - t2;
      }
      const run = { D, ms: r.ms, jobs: r.jobs, inside: r.inside, de: r.de, voxels, skin, deepSolid: L.deepSolid, storeNodes: store.size,
        tree: [...L.tree], dag: [...L.dag], kids: [...L.kids], classes: cls, stab, msSkin: tSkin, msClasses: tCls };
      rec.runs.push(run);
      const dagN = L.dag.reduce((a, b) => a + b, 0), treeN = L.tree.reduce((a, b) => a + b, 0);
      console.log(`${shape.name.padEnd(12)} D=${String(D).padStart(2)}  ${(r.ms / 1000).toFixed(1).padStart(6)} s  voxels ${voxels.toExponential(3)}  skin ${skin.toExponential(3)}  tree ${treeN.toExponential(3)}  dag ${dagN.toLocaleString().padStart(11)}  ${cls ? 'Oh ' + cls.reduce((a, b) => a + b, 0).toLocaleString().padStart(10) + '  stab ' + stab : ''}`);
      if (D === Dpic && !print) tiles.push(render(store, r.root, D, 240));
    }
    out.shapes.push(rec);
  }
  await P.close();
  out.totalMs = performance.now() - t00;
  if (!print){
    const { report } = await import('./fractal-report.mjs');
    writeFileSync(new URL('../docs/data/fractal.json', import.meta.url), JSON.stringify(out, null, 1));
    writeFileSync(new URL('../docs/fractal-results.md', import.meta.url), report(out));
    if (tiles.length){
      const { png } = await import('./dataprism.mjs');
      const W = 240, COLS = Math.min(4, tiles.length), rows = Math.ceil(tiles.length / COLS), img = new Uint8Array(3 * COLS * W * rows * W).fill(24);
      tiles.forEach((t, n) => { for (let y = 0; y < W; y++) img.set(t.subarray(3 * W * y, 3 * W * (y + 1)), 3 * (((n / COLS | 0) * W + y) * COLS * W + (n % COLS) * W)); });
      writeFileSync(new URL('../docs/images/fractal-shapes.png', import.meta.url), png(COLS * W, rows * W, img));
    }
    console.log('wrote docs/fractal-results.md, docs/data/fractal.json, docs/images/fractal-shapes.png');
  }
}
