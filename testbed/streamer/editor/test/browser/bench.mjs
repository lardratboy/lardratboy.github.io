/* The voxel painter's frame cost (docs/editor-speed.md), in headless Chrome
   on the machine's GPU by the repo's harness. Run it on an idle machine:

     node editor/test/browser/bench.mjs            # 256³, both densities
     EDITOR_BENCH_N=128 EDITOR_BENCH_DPR=2 node editor/test/browser/bench.mjs

   It measures, for each scene, view and pixel density:
     frame   ms a frame, the best of 5 batches of 10 frames, each ended
             by a readback (GPU and the page's CPU side together, nothing
             dirty);
     noskip  the same frame on a copy of the page whose shader never skips
             an empty brick (editor/bench-noskip.html, written beside the
             page and removed after), the march as it was before
             2026-11-29;
     move    ms of JS for a pointer move over the plane with the brush,
             plus the frame's CPU side after it (the ghost and the slice
             panel redrawn), which is what a hover costs the main thread;
   then a painting drag at 2× (80 pointer moves round a circle) with big
   brushes, depth and mirror: ms a move, ms a frame, and the release.

   Each scene is checked as it's timed: on a grid of 805 sample points the
   page draws what the copy without the skip draws (each channel within 2,
   and at most 2 samples off), so a skip that drew nothing can't pass for a
   fast one. Up to 2 because the two marches differ at edge pixels, about 1
   pixel in 6,000 (full frames at 2×, 2026-11-29: 176, 338 and 517 of 3.0M
   in shells, strokes and dots; the column "samples ≠" shows the count). All
   but one of those 1,031 pixels straddle an edge by paint-core's own float64
   rays (its centre and four corners don't all hit the same cell and face),
   and in the one left, a sliver between two dots, the skip and the CPU
   both miss and the plain march hits: the plain march adds tN += tD in
   float32 over hundreds of steps, the skip recomputes tN at each brick. The first try of
   this bench did exactly that: its cells were written behind writeCell's
   back, every brick read empty, and it ran 10× fast. (Against paint-core's
   raycast instead, 1-voxel dots disagree at about 1 sample in 20, the same
   on both pages: the CPU ray goes through the exact point, the pixel read
   is the one around it, and a dot is a pixel or two across. The twin test,
   editor.test.js, samples away from edges for that reason.)

   The scenes are the cases that differ for a ray march: an empty cube (the
   worst: every ray crosses it), scattered dots (as bad, plus hits), a
   thin ground, two dotted shells, painted strokes (tubes at random), and a
   solid ball (the best: rays stop at once). */
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { findChrome, serveStatic, launchChrome, REPO_ROOT } from '../../../test/browser/harness.js';

const N = Number(process.env.EDITOR_BENCH_N || 256);
const DPRS = String(process.env.EDITOR_BENCH_DPR || '1,2').split(',').map(Number);
const W = 1300, H = 820;
const chrome = findChrome();
if (!chrome){ console.log('no Chrome found (TESTBED_CHROME=/path/to/chrome)'); process.exit(0); }

// The copy without the skip: the shader's test made false, nothing else.
const SKIP = 'if (sh >= 0){';
const src = readFileSync(join(REPO_ROOT, 'editor/index.html'), 'utf8');
if (src.split(SKIP).length !== 2) throw new Error('bench: the shader\'s brick skip moved; change SKIP with it');
const NOSKIP = 'editor/bench-noskip.html';
writeFileSync(join(REPO_ROOT, NOSKIP), src.replace(SKIP, 'if (false){'));

const server = await serveStatic();
const browser = await launchChrome(chrome);
const s = browser.session;
const rows = [], drags = [];
try {
  for (const dpr of DPRS){
    await s.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: false });
    for (const page of ['editor/index.html', NOSKIP]){
      await s.send('Page.navigate', { url: `${server.origin}/${page}?test=1` });
      await s.waitFor('window.__editor && __editor.ready === true', { timeout: 20000, label: 'the editor to boot' });
      for (const scene of ['empty', 'dots', 'ground', 'shells', 'strokes', 'ball']) for (const view of ['whole', 'close']){
        const r = await s.evaluate(`(${measure})(${N}, ${JSON.stringify(scene)}, ${JSON.stringify(view)})`);
        const key = `${dpr}|${scene}|${view}`;
        let row = rows.find(x => x.key === key);
        if (!row) rows.push(row = { key, dpr, scene, view, voxels: r.voxels, canvas: r.canvas });
        if (page === NOSKIP){
          row.noskip = r.frame;
          // Sample pixels where the two differ by more than 2 in a channel: at most 2 (edge pixels, above).
          let off = 0;
          for (let i = 0; i < r.px.length; i += 3) if ([0, 1, 2].some(c => Math.abs(r.px[i + c] - row.px[i + c]) > 2)) off++;
          row.off = off;
          if (off > 2) throw new Error(`${scene} ${view} at ${dpr}×: ${off} of ${r.px.length / 3} sample pixels differ between the page and its copy without the skip`);
        } else Object.assign(row, { frame: r.frame, move: r.move, px: r.px });
      }
    }
  }
  // Painting at 2×: the drag's moves, frames and release, on the real page.
  await s.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false });
  await s.send('Page.navigate', { url: `${server.origin}/editor/index.html?test=1` });
  await s.waitFor('window.__editor && __editor.ready === true', { timeout: 20000, label: 'the editor to boot' });
  for (const [size, depth, mirror] of [[1, 1, false], [32, 1, false], [32, 8, true], [32, 32, true]])
    drags.push({ size, depth, mirror, ...await s.evaluate(`(${drag})(${N}, ${size}, ${depth}, ${mirror})`) });
} finally {
  await browser.close(); await server.close();
  rmSync(join(REPO_ROOT, NOSKIP), { force: true });
}

const f = v => v === undefined ? '' : v.toFixed(2);
console.log(`\n${N}³, ${W} × ${H} CSS pixels (ms)\n`);
console.log('| density | scene | view | voxels | frame | no skip | × | move + its frame\'s CPU | samples ≠ |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.dpr}× (${r.canvas}) | ${r.scene} | ${r.view} | ${r.voxels.toLocaleString('en')} | ${f(r.frame)} | ${f(r.noskip)} | ${(r.noskip / r.frame).toFixed(1)} | ${f(r.move)} | ${r.off} |`);
console.log('\nPainting at 2× (80 moves round a circle on the ground layer)\n');
console.log('| brush | depth | mirror | voxels | move | frame | release |');
console.log('|---|---|---|---|---|---|---|');
for (const d of drags) console.log(`| ${d.size} | ${d.depth} | ${d.mirror ? 'u, v' : '—'} | ${d.voxels.toLocaleString('en')} | ${f(d.move)} | ${f(d.frame)} | ${f(d.release)} |`);

/* ---- in the page ---- */
function measure(N, scene, view){
  const E = __editor, cells = new Uint32Array(N ** 3), c = 0xff3080c0, h = N / 2;
  let seed = 12345; const rand = () => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0) / 4294967296;
  const put = (x, y, z) => { if (x >= 0 && y >= 0 && z >= 0 && x < N && y < N && z < N) cells[x + N * (y + N * z)] = c; };
  const d2 = (x, y, z) => (x - h) ** 2 + (y - h) ** 2 + (z - h) ** 2;
  if (scene === 'dots') for (let i = 0; i < N ** 3 * 0.002; i++) put(rand() * N | 0, rand() * N | 0, rand() * N | 0);
  if (scene === 'ground') for (let z = 0; z < N; z++) for (let y = 0; y < 4; y++) for (let x = 0; x < N; x++) put(x, y, z);
  if (scene === 'ball') for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d2(x, y, z) < (0.43 * N) ** 2) put(x, y, z);
  if (scene === 'shells') for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
    const d = Math.sqrt(d2(x, y, z));
    if ((Math.abs(d - 0.23 * N) < 1 || Math.abs(d - 0.39 * N) < 1) && ((x >> 3) + (z >> 3)) % 3) put(x, y, z);
  }
  if (scene === 'strokes') for (let k = 0; k < 120; k++){
    // A stroke: a tube of radius 2 between two random points, as a brush drag on random layers leaves.
    const a = [rand() * N, rand() * N, rand() * N], b = [rand() * N, rand() * N, rand() * N], L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (let t = 0; t <= L; t += 0.5){
      const p = a.map((v, i) => v + (b[i] - v) * t / L);
      for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy + dz * dz <= 4) put(p[0] + dx | 0, p[1] + dy | 0, p[2] + dz | 0);
    }
  }
  E.newGrid(N, cells);
  if (view === 'close') Object.assign(E.cam, { target: [h, h, h], yaw: -2.4, pitch: -0.5, dist: N * 1.1 });
  E.render();
  const cv = document.querySelector('#view'), rect = cv.getBoundingClientRect(), gl = cv.getContext('webgl2'), out = new Uint8Array(4);
  // The check's samples, compared in Node with the copy without the skip.
  const px = [];
  for (let j = 1; j < 24; j++) for (let i = 1; i < 36; i++) px.push(...E.pixel(rect.width * i / 36, rect.height * j / 24).slice(0, 3));
  // The best of 5 batches of 10 frames, each ended by a readback: the least is the least disturbed.
  let t0, frame = Infinity;
  for (let b = 0; b < 5; b++){
    t0 = performance.now();
    for (let i = 0; i < 10; i++) E.render();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    frame = Math.min(frame, (performance.now() - t0) / 10);
  }
  // A hover: the pointer move's JS and the next frame's CPU side (the ghost, the slice panel).
  E.setTool('brush'); E.setSize(4);
  const P = E.screenOf([h + 0.5, E.plane.k + 0.5, h + 0.5]);
  let move = 0;
  for (let i = 0; i < 20; i++){
    const ev = new PointerEvent('pointermove', { clientX: rect.left + P[0] + 3 * (i % 5), clientY: rect.top + P[1], bubbles: true });
    t0 = performance.now(); cv.dispatchEvent(ev); E.render(); move += performance.now() - t0;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
  }
  return { voxels: E.grid.count, canvas: `${cv.width}×${cv.height}`, frame, move: move / 20, px };
}
function drag(N, size, depth, mirror){
  const E = __editor, k = 40;
  E.newGrid(N); E.setTool('brush'); E.setPlane(1, k); E.setSize(size);
  E.state.depth = depth; E.state.mirror = { u: mirror, v: mirror };
  E.render();
  const cv = document.querySelector('#view'), rect = cv.getBoundingClientRect(), gl = cv.getContext('webgl2'), out = new Uint8Array(4);
  const ev = (type, p, buttons) => new PointerEvent(type, { clientX: rect.left + p[0], clientY: rect.top + p[1], button: 0, buttons, bubbles: true, pointerId: 1 });
  const pts = [];
  for (let i = 0; i <= 80; i++){ const a = i / 80 * Math.PI * 2; pts.push(E.screenOf([N / 2 + 0.35 * N * Math.cos(a), k + 0.5, N / 2 + 0.35 * N * Math.sin(a)])); }
  let move = 0, frame = 0, t0;
  cv.dispatchEvent(ev('pointerdown', pts[0], 1));
  for (const p of pts.slice(1)){
    t0 = performance.now(); cv.dispatchEvent(ev('pointermove', p, 1)); move += performance.now() - t0;
    t0 = performance.now(); E.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); frame += performance.now() - t0;
  }
  t0 = performance.now(); cv.dispatchEvent(ev('pointerup', pts[80], 0)); const release = performance.now() - t0;
  E.state.depth = 1; E.state.mirror = { u: false, v: false };
  return { voxels: E.grid.count, move: move / 80, frame: frame / 80, release };
}
