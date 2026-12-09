/* A deep grammar world, flown (docs/dive-alternatives.md, alternative 1: a deep D
   instead of a re-root; the readings are docs/grammar-findings.md §12).

     node experiments/grammar-deep.mjs                     # ~20 min on the GPU
     node experiments/grammar-deep.mjs --only=frame10 --D=20,32
     node experiments/grammar-deep.mjs --D=38 --colour=levels   # findings §13.3

   The dive re-rooted a D = 12 world as the eye came close, and you found the
   swap worse than no dive. The other way to more detail is a deeper world: a
   grammar costs a constant number of nodes a level, so D = 38 is a few
   thousand nodes. This dives into one at a steady zoom: from the opening
   view, aimed at a solid voxel deep in the world (so the middle ray hits),
   the eye moved each frame toward the point under the middle of the view
   (edit-core's pick on the same world built here, again at each stop) so that the
   distance halves every second: a level a second, until it's 4 voxels off.
   Two tries didn't work. W held toward a chosen point at the page's fly speed
   (the clearance, voxels a second) stalled where the line grazed a strut
   100,000 voxels short: steering is the user's. And the wheel's dolly keeps
   the push-through threshold it had when the dolly began (side/6 from the
   opening view), so a held wheel pushes through the world instead of closing
   in: it's an orbit camera's dolly, not a zoom. Per run:

     - the dive: how long, and how long a level took, median;
     - the frames while diving: the interval between frames (median, 95th
       percentile, worst), the cubes drawn and the lods and chunks in the cut
       (most), and how often the cut wasn't resident (chunks missing);
     - four stops on the way, at 2^(D−3), 2^16, 2^8 and 2^4 voxels from the
       point: the wheel stopped, the cut left to fill, a picture, the cubes
       and lods. docs/images/grammar-deep-<world>-d<D>.png is the four, left
       to right.

   `?depth=` past 20 was the page's link-only deep depth then (GRAMMAR_DEEP; the
   menu has offered even D to 38 since findings Q16 (b), GRAMMAR_D.deep). Times
   are read, so it runs on an idle machine. Frame intervals are the page's own
   (requestAnimationFrame), headless Chrome on the machine's GPU. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findChrome, serveStatic, launchChrome, REPO_ROOT } from '../test/browser/harness.js';
import { decodePng, encodePng } from './mesh-asset.mjs';
import { createStore, EMPTY, FULL } from '../dag-core.js';
import * as G from '../grammar-core.js';
import { pick } from '../edit-core.js';

const args = process.argv.slice(2), arg = k => { const a = args.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const ONLY = arg('only') ? arg('only').split(',') : ['frame10', 'flakecube'];
const DS = arg('D') ? arg('D').split(',').map(Number) : [20, 24, 28, 32, 36, 38];
/* --colour=levels: the colour at every level (findings Q18 (b)), ?grammarcolour=levels.
   The pictures are then grammar-deep-<world>-d<D>-levels.png, and every run prints
   how long the opening view and each stop took to fill: that's where the colour's
   cost a sample shows. */
const LOOK = arg('colour') === 'levels' ? 'levels' : 'fixed';
const W = 1000, H = 680, STOPS = D => [2 ** (D - 3), 2 ** 16, 2 ** 8, 2 ** 4].filter((d, i, a) => i === 0 || d < a[0]);
const FLIGHT_MS = 240000;

/* Where to aim: a solid voxel's centre, by a fixed walk down non-empty children,
   in float arithmetic (grammar-dive.mjs's solidVoxel builds its answer with `|=`
   and `<<`, which stop at 2^31). Aimed at, the middle ray is sure to hit something
   on the way; at the world's centre it can pass through the holes and miss, and
   the dolly then flies off into the air (the first run's). */
function solidAt(name, D, seed = 7){
  const st = createStore(), b = G.buildGrammar(st, G.validate(G.grammarByName(name)), D);
  WORLD = { store: st, root: b.root, D };
  let id = b.root, h = seed | 0;
  const v = [0, 0, 0];
  for (let k = D - 1; k >= 0; k--){
    const opts = [];
    for (let o = 0; o < 8; o++) if (id === FULL || st.child(id, o) !== EMPTY) opts.push(o);
    h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) + 0x297a2d39 | 0;
    const o = opts[(h >>> 0) % opts.length];
    v[0] += (o & 1) * 2 ** k; v[1] += (o >> 1 & 1) * 2 ** k; v[2] += (o >> 2) * 2 ** k;
    if (id !== FULL) id = st.child(id, o);
  }
  return v.map(x => x + 0.5);
}
let WORLD = null;

const chrome = findChrome();
if (!chrome){ console.error('no Chrome found'); process.exit(1); }
const server = await serveStatic(), browser = await launchChrome(chrome), s = browser.session;
await s.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const hide = `(() => { for (const id of ['corner', 'fps', 'tris', 'ctl', 'hud', 'toast']){ const e = document.getElementById(id); if (e) e.style.display = 'none'; } return true; })()`;
const resident = (ms = 120000) => `(async () => { const t0 = performance.now(); while (!(window.__stream && __stream.cut && __stream.missing === 0 && __stream.pending === 0 && __stream.holes === 0)) { if (performance.now() - t0 > ${ms}) return false; await new Promise(r => setTimeout(r, 50)); } await new Promise(r => setTimeout(r, 500)); return true; })()`;
const capture = async () => { const { data } = await s.send('Page.captureScreenshot', { format: 'png' }); return decodePng(Buffer.from(data, 'base64')); };
/* The zoom, in the page: each frame the eye is P − (P − eye₀)·2^(−t/1 s), P the
   point under the middle of the view, found by edit-core's pick on the same world
   built here (exact, in float64). The first version read the page's raster distance
   (renderDistances), a 24-bit depth at 8 × the side: it resolves 2^(D − 21) voxels,
   2,048 at D = 32, so past D = 28 its last legs went nowhere and at D = 38 the eye
   never moved. It runs while __deepZoom.on. */
async function zoomTo(){
  const c = JSON.parse(await s.evaluate('JSON.stringify(__camera.state())'));
  const f = [Math.cos(c.pitch) * Math.sin(c.yaw), Math.sin(c.pitch), Math.cos(c.pitch) * Math.cos(c.yaw)];
  const hit = pick(WORLD.store, WORLD.root, WORLD.D, c.eye, f);
  if (!hit) return false;
  const P = c.eye.map((e, a) => e + hit.t * f[a]);
  await s.evaluate(`(() => { const P = ${JSON.stringify(P)}, e0 = __camera.state().eye, d0 = ${hit.t}, Z = window.__deepZoom = { on: true, t0: performance.now(), r: d0 };
    const step = t => { if (!Z.on) return; const k = 2 ** (-(t - Z.t0) / 1000); Z.r = d0 * k; __camera.to(e0.map((e, a) => P[a] - (P[a] - e) * k)); requestAnimationFrame(step); };
    requestAnimationFrame(step); return true; })()`);
  return true;
}
const sample = `JSON.stringify({ t: performance.now(), cam: __camera.state(), cubes: __stream.view.instances, lods: __stream.cut ? __stream.cut.lods : [], leaves: __stream.cut ? __stream.cut.leaves : 0, missing: __stream.missing, pending: __stream.pending, holes: __stream.holes })`;
// The page's frames: requestAnimationFrame's times, kept while `on`.
const recorder = `(() => { const R = window.__deepRec = { on: false, t: [] }; const f = t => { if (R.on) R.t.push(t); requestAnimationFrame(f); }; requestAnimationFrame(f); return true; })()`;

function strip(frames){
  const half = frames.map(f => ({ w: f.w >> 1, h: f.h >> 1, at: (x, y, c) => (f.rgba[4 * (2 * y * f.w + 2 * x) + c] + f.rgba[4 * (2 * y * f.w + 2 * x + 1) + c] + f.rgba[4 * ((2 * y + 1) * f.w + 2 * x) + c] + f.rgba[4 * ((2 * y + 1) * f.w + 2 * x + 1) + c]) / 4 }));
  const Gp = 6, w = half.reduce((a, f) => a + f.w, 0) + Gp * (half.length - 1), h = half[0].h, rgb = new Uint8Array(3 * w * h).fill(40);
  let x0 = 0;
  for (const f of half){ for (let y = 0; y < h; y++) for (let x = 0; x < f.w; x++) for (let c = 0; c < 3; c++) rgb[3 * (y * w + x0 + x) + c] = f.at(x, y, c); x0 += f.w + Gp; }
  return encodePng(w, h, rgb);
}
const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : NaN; };

const rows = [];
for (const world of ONLY) for (const D of DS){
  if (D % G.grammarStep(G.grammarByName(world))) continue;
  const side = 2 ** D, eye = [-0.4, 1.3, -0.6].map(v => v * side), aim = solidAt(world, D), v = aim.map((t, a) => t - eye[a]);
  const yaw = Math.atan2(v[0], v[2]), pitch = Math.atan2(v[1], Math.hypot(v[0], v[2]));
  const url = `world=grammar:${world}&depth=${D}&eye=${eye.join(',')}&yaw=${yaw}&pitch=${pitch}&hud=0&quiet${LOOK === 'levels' ? '&grammarcolour=levels' : ''}`;
  await s.send('Page.navigate', { url: `${server.origin}/stream-viewer.html?${url}` });
  await s.waitFor('window.__stream && window.__stream.cut && window.__camera', { timeout: 120000, label: url });
  const opened = JSON.parse(await s.evaluate('JSON.stringify({ D: __stream.world.D, nodes: __stream.world.nodes })'));
  if (opened.D !== D) throw new Error(`${world}: asked for D = ${D}, the page opened ${opened.D}`);
  const tOpen = Date.now();
  if (!await s.evaluate(resident(), { awaitPromise: true })) throw new Error(`${world} D ${D}: the opening view never resident`);
  // Less the half second resident() waits once it is.
  const openMs = Date.now() - tOpen - 500;
  await s.evaluate(hide);
  await s.evaluate(recorder);

  const samples = [], stops = [], pics = [];
  let stopAt = STOPS(D), flyMs = 0, ended = 'arrived';
  const t0 = Date.now();
  await s.evaluate('__deepRec.on = true');
  let tFly = Date.now();
  if (!await zoomTo()) throw new Error(`${world} D ${D}: nothing under the middle of the view`);
  for (;;){
    await new Promise(r => setTimeout(r, 100));
    const x = JSON.parse(await s.evaluate(sample));
    x.d = await s.evaluate('__deepZoom.r'); samples.push(x);
    if (stopAt.length && x.d <= stopAt[0]){
      await s.evaluate('__deepZoom.on = false; __deepRec.on = false'); flyMs += Date.now() - tFly;
      const tFill = Date.now(), ok = await s.evaluate(resident(), { awaitPromise: true }), fillMs = Date.now() - tFill - 500;
      const y = JSON.parse(await s.evaluate(sample));
      pics.push(await capture());
      stops.push({ at: stopAt[0], d: x.d, cubes: y.cubes, lods: y.lods, leaves: y.leaves, resident: ok, clear: y.cam.clear, fillMs });
      stopAt = stopAt.slice(1);
      await s.evaluate('__deepRec.t.push(-1); __deepRec.on = true'); tFly = Date.now();
      if (!await zoomTo()) throw new Error(`${world} D ${D}: nothing under the middle of the view at a stop`);
    }
    if (x.d < 4) break;
    if (Date.now() - t0 > FLIGHT_MS){ ended = 'timed out'; break; }
  }
  await s.evaluate('__deepZoom.on = false');
  flyMs += Date.now() - tFly;
  const frames = JSON.parse(await s.evaluate('(() => { __deepRec.on = false; const t = __deepRec.t, d = []; for (let i = 1; i < t.length; i++) if (t[i] >= 0 && t[i - 1] >= 0) d.push(t[i] - t[i - 1]); return JSON.stringify(d.filter(x => x < 5000)); })()'));
  // A level: the time for the distance to the target to halve, while flying.
  const level = [];
  for (let i = 0, j = 0; i < samples.length; i++){
    while (j < samples.length && samples[j].d > samples[i].d / 2) j++;
    if (j < samples.length && j > i) level.push(samples[j].t - samples[i].t);
  }
  const end = samples[samples.length - 1];
  const row = { world, D, look: LOOK, openMs, nodes: opened.nodes, ended, flyS: flyMs / 1000, endD: end.d, endClear: end.cam.clear,
                levelMs: q(level, 0.5), frameMs: [q(frames, 0.5), q(frames, 0.95), Math.max(...frames)],
                cubesMax: Math.max(...samples.map(x => x.cubes)), lodsMax: Math.max(...samples.map(x => x.lods.length)), leavesMax: Math.max(...samples.map(x => x.leaves)),
                missingShare: samples.filter(x => x.missing > 0).length / samples.length, stops };
  rows.push(row);
  console.log(JSON.stringify(row));
  if (pics.length) writeFileSync(join(REPO_ROOT, 'docs/images', `grammar-deep-${world}-d${D}${LOOK === 'levels' ? '-levels' : ''}.png`), strip(pics));
}
await browser.close(); await server.close();

console.log('\n| world | D | nodes | flight | a level, median | frame ms: median, 95%, worst | cubes, most | lods in the cut, most | chunks, most | samples not resident | end: radius, clearance |');
console.log('|---|---:|---:|---|---:|---|---:|---:|---:|---:|---|');
for (const r of rows) console.log(`| ${r.world} | ${r.D} | ${r.nodes.toLocaleString()} | ${r.flyS.toFixed(0)} s, ${r.ended} | ${(r.levelMs / 1000).toFixed(2)} s | ${r.frameMs.map(x => x.toFixed(1)).join(', ')} | ${(r.cubesMax / 1e6).toFixed(2)}M | ${r.lodsMax} | ${r.leavesMax.toLocaleString()} | ${(100 * r.missingShare).toFixed(0)}% | ${r.endD.toFixed(1)}, ${r.endClear.toFixed(1)} |`);
console.log(`\n| world | D | stop (voxels to the point) | cubes | lods | chunks | resident | fill ms (${LOOK}) |`);
console.log('|---|---:|---:|---:|---|---:|---|---:|');
for (const r of rows){
  console.log(`| ${r.world} | ${r.D} | the opening view | | | | yes | ${r.openMs.toLocaleString()} |`);
  for (const t of r.stops) console.log(`| ${r.world} | ${r.D} | 2^${Math.log2(t.at)} | ${(t.cubes / 1e6).toFixed(2)}M | ${t.lods[0]}–${t.lods[t.lods.length - 1]} | ${t.leaves.toLocaleString()} | ${t.resident ? 'yes' : 'no'} | ${t.fillMs.toLocaleString()} |`);
}
