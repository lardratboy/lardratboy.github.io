/* The voxel painter (editor/index.html) in headless Chrome on the machine's
   GPU (TESTBED_GL=software for SwiftShader), by the repo's harness. The
   cores' rules are held in Node (editor/test/*.test.js); this holds the
   page's wiring to them, with real mouse and key events:
     - a click on the plane paints the one cell under the pointer;
     - a size-3 brush dragged with pointer samples three cells apart paints
       the stamp along the whole line (no gaps), paint-core's footprint
       worked out here;
     - Ctrl+Z undoes the drag and Ctrl+Shift+Z redoes it;
     - THE TWIN: the ray march on the GPU against paint-core's raycast on
       the CPU, pixel by pixel over a grid of samples (away from edges),
       with blobs loaded whole and a rectangle painted on top by the mouse
       (a partial upload), and again with the cut-away on: red where the
       CPU says a voxel, not red where it says none;
     - the keys: ↑ moves the plane, X turns it about the cell under the
       pointer, F puts it on the face under the pointer;
     - the slice panel: a click paints the cell it shows there (v up where
       v is y), and Tab's big slice paints too;
     - RGB666: the picker, the hex box and a palette swatch give six-bit
       colours (the swatch drawn as the colour it paints, the levels in the
       header), and a pasted PNG's colours are snapped;
     - extrude: Alt+⇧↑ carries a layer 4 up over a layer with its own
       voxels, as paint-core's extrudeLayer says, in one undo; depth 3 makes
       a click three layers deep, away from the eye, as applyDeep says;
     - DPaint's right button: a click erases the brush's shape, a drag with
       the built-in brush erases the stamp along the line, and off the plane
       a right-drag still orbits;
     - DPaint's brush: B and a real drag pick up paint-core's pickUp of the
       rectangle; x and z flip and turn it; a click on a plane of another
       axis stamps it there as paint-core's stamp says (the picture the
       same, its rows the slice panel's), F3's Replace writes its air too,
       a right-drag cuts; the ghost shows the brush's own colours on the GPU;
       ⌘C puts it on the real clipboard as a PNG whose RGBA is the brush's,
       ⌘V (the browser's paste) brings it back exactly, ⇧⌘C copies the
       whole layer as an N × N image, and alpha under 128 pastes as air;
   then mutants of the page (PAGE_MUTANTS, copies as editor/mutant-editor-<k>.html,
   removed after), each of which the same probe must catch. Saving and
   opening go through the real Save button and file input: the download,
   read in Node by file-core, is the page's grid cell for cell, and a file
   written in Node opens as its grid. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, rmSync, mkdtempSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { findChrome, serveStatic, launchChrome, REPO_ROOT } from '../../../test/browser/harness.js';
import { createGrid, createFootprint, strokeLine, stampOf, cellRgb, writeCell, indexOf } from '../../paint-core.js';
import { writeGrid, openGrid } from '../../file-core.js';

const chrome = findChrome();
const skip = chrome ? false : 'no Chrome found (TESTBED_CHROME=/path/to/chrome to point at one, =0 to skip)';
const PAGE = process.env.EDITOR_PAGE || 'editor/index.html';
let server, browser, errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fnv = cells => { let h = 0x811c9dc5; for (const c of cells) h = Math.imul(h ^ c, 16777619) >>> 0; return h; };

before(async () => {
  if (skip) return;
  server = await serveStatic();
  browser = await launchChrome(chrome);
  browser.session.ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  });
  await browser.session.send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 820, deviceScaleFactor: 1, mobile: false });
  // The real clipboard, for ⌘C and ⌘V (headless Chrome grants it, and needs the page focused).
  await browser.session.send('Browser.grantPermissions', { origin: server.origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  await browser.session.send('Emulation.setFocusEmulationEnabled', { enabled: true });
});
after(async () => { if (browser) await browser.close(); if (server) await server.close(); });

async function load(page){
  const s = browser.session;
  errors.length = 0;
  await s.send('Page.navigate', { url: `${server.origin}/${page}?test=1` });
  await s.waitFor('window.__editor && __editor.ready === true', { timeout: 20000, label: 'the editor to boot' });
}

/* The probe: every wiring check, as a list of failures (empty for the real page). */
async function probe(){
  const s = browser.session, fails = [];
  const check = (ok, what) => { if (!ok) fails.push(what); };
  const E = expr => s.evaluate(expr);
  const rect = async id => E(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()`);
  const view = await rect('view');
  const at = async p => { const [x, y] = await E(`__editor.screenOf(${JSON.stringify(p)})`); return [x + view[0], y + view[1]]; };
  const mouse = (type, [x, y], extra = {}) => s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
  const hoverTo = async p => mouse('mouseMoved', p, { button: 'none', buttons: 0 });
  const key = async (k, code, vk, modifiers = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await s.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers }); };
  const solids = () => E(`(() => { const g = __editor.grid, out = []; for (let i = 0; i < g.cells.length; i++) if (g.cells[i]) out.push(i); return out; })()`);
  const N = 64, idx = (x, y, z) => x + N * (y + N * z);
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const RED = cellRgb(230, 30, 30);

  check(await E('__editor.render()') === 0, 'a GL error at boot');
  await E(`(() => { __editor.setTool('brush'); __editor.setSize(1); __editor.useColour(${RED}); return 1; })()`);

  // A click on the ground plane (y = 0) paints the cell under the pointer.
  const p0 = await at([12.5, 0.5, 40.5]);
  await hoverTo(p0); await mouse('mousePressed', p0); await mouse('mouseReleased', p0);
  check(same(await solids(), [idx(12, 0, 40)]), 'a click paints the cell under the pointer');

  // A size-3 drag, samples three cells apart: the stamp along the whole line.
  await E('__editor.setSize(3)');
  const path = [[20, 10], [23, 12], [26, 14], [29, 16], [32, 18]];
  await hoverTo(await at([path[0][0] + 0.5, 0.5, path[0][1] + 0.5]));
  await mouse('mousePressed', await at([path[0][0] + 0.5, 0.5, path[0][1] + 0.5]));
  for (const [u, v] of path.slice(1)) await mouse('mouseMoved', await at([u + 0.5, 0.5, v + 0.5]));
  await mouse('mouseReleased', await at([path[4][0] + 0.5, 0.5, path[4][1] + 0.5]));
  const fp = createFootprint(N), st = stampOf(3, true);
  for (let i = 1; i < path.length; i++) strokeLine(fp, ...path[i - 1], ...path[i], st);
  const want = [idx(12, 0, 40), ...fp.cells.map(([u, v]) => idx(u, 0, v))].sort((a, b) => a - b);
  const got = await solids();
  check(same(got, want), `the drag paints the stamp along the line (${got.length} cells, ${want.length} wanted)`);

  // Undo and redo, by the keys.
  await key('z', 'KeyZ', 90, 2);
  check(same(await solids(), [idx(12, 0, 40)]), 'Ctrl+Z undoes the drag');
  await key('Z', 'KeyZ', 90, 2 | 8);
  check(same(await solids(), want), 'Ctrl+Shift+Z redoes it');

  // THE TWIN. Blobs loaded whole (pure red on the CPU side's terms), then a rectangle
  // painted by the mouse on the plane y = 20 (a partial upload).
  await E(`(() => {
    const N = 64, cells = new Uint32Array(N ** 3);
    const blobs = [[20, 12, 22, 9], [44, 30, 40, 12], [30, 44, 18, 8], [12, 6, 50, 7]];
    for (const [cx, cy, cz, R] of blobs) for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < R * R) cells[x + N * (y + N * z)] = ${RED};
    __editor.newGrid(N, cells); __editor.setPlane(1, 20);
    __editor.setTool('rect'); document.getElementById('filled').checked = true; document.getElementById('filled').dispatchEvent(new Event('change'));
    return 1; })()`);
  const r0 = await at([4.5, 20.5, 6.5]), r1 = await at([40.5, 20.5, 30.5]);
  await hoverTo(r0); await mouse('mousePressed', r0); await mouse('mouseMoved', r1); await mouse('mouseReleased', r1);
  check(await E('__editor.grid.cells[4 + 64 * (20 + 64 * 6)]') === RED && await E('__editor.grid.cells[40 + 64 * (20 + 64 * 30)]') === RED, 'the rectangle painted by the mouse');
  await E(`(() => { __editor.setTool('pick'); __editor.state.showPlane = false; return 1; })()`);
  for (const cut of [false, true]){
    // Closer than the default, so a voxel is about 8 pixels across.
    await E(`(() => { __editor.state.cut = ${cut}; if (${cut}) __editor.setPlane(2, 30); __editor.cam.dist = 100; __editor.render(); return 1; })()`);
    const r = await E(`(() => {
      const c = document.getElementById('view').getBoundingClientRect(), out = { hits: 0, misses: 0, bad: [] };
      // Only where the CPU says the same (a voxel or none) 2 pixels round: a silhouette's edge is a pixel's rounding.
      const key = h => h ? 'hit' : '-';
      for (let j = 1; j < 40; j++) for (let i = 1; i < 60; i++){
        const px = c.width * i / 60, py = c.height * j / 40, h = __editor.cpuHit(px, py), k = key(h);
        if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => key(__editor.cpuHit(px + a, py + b)) !== k)) continue;
        const p = __editor.pixel(px, py), red = p[0] > p[1] + 60 && p[0] > p[2] + 60;
        if (h) out.hits++; else out.misses++;
        if (!!h !== red) out.bad.push([Math.round(px), Math.round(py), h ? h.join(',') : '-', p.slice(0, 3).join(',')]);
      }
      return out; })()`);
    check(r.hits > 100 && r.misses > 100 && r.bad.length === 0, `the twin${cut ? ' (cut away)' : ''}: ${r.bad.length} of ${r.hits} hits and ${r.misses} misses disagree ${JSON.stringify(r.bad.slice(0, 3))}`);
  }

  // The keys. ↑ moves the plane; X turns it about the cell under the pointer; F onto a face.
  await E(`(() => { __editor.state.cut = false; __editor.state.showPlane = true; __editor.newGrid(64); __editor.setTool('brush'); return 1; })()`);
  await hoverTo(await at([30.5, 0.5, 9.5]));
  await key('ArrowUp', 'ArrowUp', 38);
  check(JSON.stringify(await E('__editor.plane')) === '{"axis":1,"k":1}', '↑ moves the plane a layer');
  await hoverTo(await at([30.5, 1.5, 9.5]));
  await key('X', 'KeyX', 88, 8);
  check(JSON.stringify(await E('__editor.plane')) === '{"axis":0,"k":30}', '⇧X turns the plane about the cell under the pointer');
  await E(`(() => { const N = 64, c = new Uint32Array(N ** 3); c[17 + N * (5 + N * 33)] = ${RED}; __editor.newGrid(N, c); __editor.render(); return 1; })()`);
  await hoverTo(await at([17.5, 6, 33.5]));
  await key('f', 'KeyF', 70);
  check(JSON.stringify(await E('__editor.plane')) === '{"axis":1,"k":6}', 'F puts the plane on the face under the pointer');

  // The slice panel: the plane z = 9, its top-left cell is (u 0, v 63): x 0, y 63.
  await E(`(() => { __editor.newGrid(64); __editor.setPlane(2, 9); __editor.setTool('brush'); __editor.setSize(1); return 1; })()`);
  await E(`document.getElementById('slice').scrollIntoView()`);
  const sl = await rect('slice'), cellPx = sl[2] / 64;
  const sp = [sl[0] + cellPx * 0.5, sl[1] + cellPx * 0.5];
  await mouse('mouseMoved', sp, { button: 'none', buttons: 0 }); await mouse('mousePressed', sp); await mouse('mouseReleased', sp);
  check(same(await solids(), [idx(0, 63, 9)]), 'a click on the slice paints the cell shown there');
  // Tab: the big slice view, the plane y = 2 (v is z, downward): cell (u 10, v 20).
  await E(`(() => { __editor.newGrid(64); __editor.setPlane(1, 2); return 1; })()`);
  await key('Tab', 'Tab', 9);
  const big = await rect('slice2'), bp = [big[0] + big[2] * 10.5 / 64, big[1] + big[3] * 20.5 / 64];
  check(big[2] > 300, 'Tab shows the big slice');
  await mouse('mouseMoved', bp, { button: 'none', buttons: 0 }); await mouse('mousePressed', bp); await mouse('mouseReleased', bp);
  check(same(await solids(), [idx(10, 2, 20)]), 'a click on the big slice paints its cell');
  await key('Tab', 'Tab', 9);
  check(await E('__editor.render()') === 0, 'a GL error');
  // A mutant can leave the page where a later step can't go on (no brush picked up): that's a catch, not a crash.
  try { await brushProbe(check, { E, at, mouse, hoverTo, key, view }); } catch (e){ check(false, `the brush probe stopped: ${String(e.message).split('\n')[0]}`); }
  try { await colourExtrudeProbe(check, { E, at, mouse, hoverTo, key }); } catch (e){ check(false, `the RGB666 and extrude probe stopped: ${String(e.message).split('\n')[0]}`); }
  return fails;
}

/* RGB666 and extrude. The oracle is paint-core, imported in the page. */
async function colourExtrudeProbe(check, { E, at, mouse, hoverTo, key }){
  // The picker and the hex box give six-bit colours; a swatch is drawn as the colour it paints.
  const pick = await E(`(async () => { const P = await import('./paint-core.js'), out = {};
    const pk = document.getElementById('picker'); pk.value = '#010203'; pk.dispatchEvent(new Event('input'));
    out.picker = __editor.state.colour === P.cellRgb(1, 2, 3) && P.rgbOf(__editor.state.colour).join() === '0,0,4';
    const hx = document.getElementById('hex'); hx.value = '#fe7f81'; hx.dispatchEvent(new Event('change'));
    out.hex = __editor.state.colour === P.cellRgb(254, 127, 129) && hx.value === P.hexOf(P.cellRgb(254, 127, 129));
    // The first swatch, #111317, isn't a six-bit colour (0x11 is level 4, read back as 0x10): it must show and paint #101014.
    const sw = document.querySelector('#palette .sw');
    sw.click();
    out.swatch = sw.classList.contains('on') && P.hexOf(__editor.state.colour) === sw.dataset.hex && P.cellOfHex(sw.dataset.hex) === __editor.state.colour;
    out.levels = document.getElementById('hexOut').textContent.endsWith(P.levelsOf(__editor.state.colour).join(' '));
    return JSON.stringify(out); })()`);
  check(!/false/.test(pick), `the picker, hex box and palette give RGB666 colours (${pick})`);
  // A pasted image's colours snap too: a PNG of (1, 2, 3) and (130, 129, 250) through the real clipboard.
  const mod = process.platform === 'darwin' ? 4 : 2;
  await E(`(async () => { const c = document.createElement('canvas'); c.width = 2; c.height = 1;
    c.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.of(1, 2, 3, 255, 130, 129, 250, 255), 2, 1), 0, 0);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); __editor.setCustom(null); return 1; })()`);
  await browser.session.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: mod, commands: ['paste'] });
  await browser.session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: mod });
  const snapped = await browser.session.waitFor(`(async () => { const P = await import('./paint-core.js'), b = __editor.brush; return !!b && b.w === 2 && b.px[0] === P.cellRgb(1, 2, 3) && b.px[1] === P.cellRgb(130, 129, 250); })()`, { timeout: 10000, label: 'the snapped paste' }).catch(() => false);
  check(snapped, 'a pasted image\'s colours are snapped to RGB666');

  // Alt+⇧↑: the layer y = 3 (a pattern, with air) extruded 4 layers over a layer y = 5 that has its own voxels.
  await E(`(async () => { const P = await import('./paint-core.js'), N = 64, c = new Uint32Array(N ** 3);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++){ if ((x + 2 * z) % 5 < 2) c[x + N * (3 + N * z)] = P.cellRgb(x * 4, 90, z * 4); if ((x * z) % 7 === 1) c[x + N * (5 + N * z)] = P.cellRgb(250, 250, 0); }
    __editor.newGrid(N, c); __editor.setPlane(1, 3); window.__before = __editor.grid.cells.slice();
    document.getElementById('extrudeN').value = 4; document.getElementById('extrudeN').dispatchEvent(new Event('change')); return 1; })()`);
  await key('ArrowUp', 'ArrowUp', 38, 1 | 8);
  const ex = await E(`(async () => { const P = await import('./paint-core.js'), g = P.createGrid(64, __before.slice()), st = P.createStroke(g);
    P.extrudeLayer(st, P.createPlane(1, 3), 4, 1); let bad = 0; for (let i = 0; i < g.cells.length; i++) if (g.cells[i] !== __editor.grid.cells[i]) bad++;
    return { bad, plane: __editor.plane.k, undo: __editor.history.undo }; })()`);
  check(ex.bad === 0 && ex.plane === 7 && ex.undo === 1, `Alt+⇧↑ extrudes the layer 4 up in one stroke (${JSON.stringify(ex)})`);
  await key('z', 'KeyZ', 90, 2);
  check(await E(`__editor.grid.cells.every((c, i) => c === __before[i])`), 'one undo takes the whole extrude back');

  // Depth 3: a click on the plane y = 20, seen from above, paints layers 20, 19, 18.
  await E(`(async () => { const P = await import('./paint-core.js'); __editor.newGrid(64); __editor.setPlane(1, 20); __editor.setTool('brush'); __editor.setSize(3); __editor.useColour(P.cellRgb(40, 200, 90));
    const d = document.getElementById('depth'); d.value = 3; d.dispatchEvent(new Event('input')); return 1; })()`);
  const dp = await at([30.5, 20.5, 30.5]);
  await hoverTo(dp); await mouse('mousePressed', dp); await mouse('mouseReleased', dp);
  const deep = await E(`(async () => { const P = await import('./paint-core.js'), g = P.createGrid(64), st = P.createStroke(g), fp = P.createFootprint(64);
    fp.stamp(30, 30, P.stampOf(3, true)); P.applyDeep(st, P.createPlane(1, 20), fp.cells, 'paint', P.cellRgb(40, 200, 90), 3, -1);
    let bad = 0; for (let i = 0; i < g.cells.length; i++) if (g.cells[i] !== __editor.grid.cells[i]) bad++;
    const d = document.getElementById('depth'); d.value = 1; d.dispatchEvent(new Event('input'));
    return { bad, count: __editor.grid.count }; })()`);
  check(deep.bad === 0 && deep.count === 15, `depth 3 paints three layers going away from the eye (${JSON.stringify(deep)})`);
}

/* DPaint's brush, and the clipboard. The oracle is paint-core itself,
   imported in the page: what's held here is the page's wiring to it. */
async function brushProbe(check, { E, at, mouse, hoverTo, key, view }){
  const s = browser.session;
  // A pattern on the ground layer y = 3: no two cells alike, some air.
  await E(`(async () => {
    const N = 64, c = new Uint32Array(N ** 3);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if ((x * 3 + z * 5) % 7) c[x + N * (3 + N * z)] = (0xff000000 | (x * 4) | (z * 4) << 8 | ((x + z) * 2) << 16) >>> 0;
    __editor.newGrid(N, c); __editor.setPlane(1, 3); __editor.setMode('matte'); __editor.setCustom(null); __editor.render(); return 1; })()`);
  // B, then a real drag from cell (10, 12) to (17, 16) on the plane.
  await key('b', 'KeyB', 66);
  const a = await at([10.5, 3.5, 12.5]), b = await at([17.5, 3.5, 16.5]);
  await hoverTo(a); await mouse('mousePressed', a); await mouse('mouseMoved', b); await mouse('mouseReleased', b);
  const picked = await E(`(async () => { const P = await import('./paint-core.js'), w = P.pickUp(__editor.grid, __editor.plane, 10, 12, 17, 16), b = __editor.brush;
    return { ok: !!b && b.w === w.w && b.h === w.h && b.px.every((v, i) => v === w.px[i]), tool: __editor.state.tool, size: b && [b.w, b.h] }; })()`);
  check(picked.ok, `B and a drag pick up the rectangle (${JSON.stringify(picked.size)})`);
  check(picked.tool === 'brush', 'after a pick-up the draw tool is next');
  // z turns it a quarter clockwise, x flips it.
  await E(`(window.__orig = __editor.brush, 1)`);
  await key('z', 'KeyZ', 90); await key('x', 'KeyX', 88);
  check(await E(`(async () => { const P = await import('./paint-core.js'), w = P.flipX(P.rotate(__orig)), b = __editor.brush; return b.w === w.w && b.h === w.h && b.px.every((v, i) => v === w.px[i]); })()`), 'z then x: turned and flipped');
  // Stamped by a click on the plane z = 40 (its v is y: rows upward), into an empty layer.
  // (The layer already holds the y = 3 row of the pattern: kept, to start the expected layer from.)
  await E(`(async () => { const P = await import('./paint-core.js'); __editor.setPlane(2, 40); const g = __editor.grid, N = 64;
    window.__before = Uint32Array.from({ length: N * N }, (_, i) => g.cells[P.planeIndex(g, __editor.plane, i % N, i / N | 0)]); return 1; })()`);
  const sp = await at([30.5, 30.5, 40.5]);
  await hoverTo(sp); await mouse('mousePressed', sp); await mouse('mouseReleased', sp);
  const stamped = await E(`(async () => { const P = await import('./paint-core.js'), g = __editor.grid, pl = __editor.plane, N = g.N, fp = P.createFootprint(N);
    fp.stamp(30, 30, P.brushStamp(__editor.brush, pl, 'matte'));
    const want = __before.slice(); for (const [u, v, val] of fp.cells) want[u + N * v] = val;
    let bad = 0; for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) if (g.cells[P.planeIndex(g, pl, u, v)] !== want[u + N * v]) bad++;
    // The same picture: the stamped rectangle picked up again is the brush.
    const br = __editor.brush, [hx, hy] = br.handle, back = P.pickUp(g, pl, 30 - hx, 30 + hy - (br.h - 1), 30 - hx + br.w - 1, 30 + hy);
    return { bad, same: back.px.every((v, i) => v === br.px[i]), n: fp.cells.length }; })()`);
  check(stamped.bad === 0 && stamped.n > 20, `a click stamps the brush on the z plane (${stamped.bad} cells wrong)`);
  check(stamped.same, 'picked up on y, put down on z: the same picture');
  // The ghost shows the brush's own colours: a brush of a blue cell and a green one, head-on over empty cells.
  const ghost = await E(`(async () => { const P = await import('./paint-core.js');
    __editor.newGrid(64); __editor.setPlane(2, 20); __editor.headOn(); __editor.setMode('matte');
    __editor.setCustom(P.placeHandle(P.createBrush(2, 1, Uint32Array.of(P.cellRgb(20, 40, 250), P.cellRgb(30, 240, 40))), 'tl')); __editor.useColour(P.cellRgb(250, 30, 30));
    return 1; })()`);
  const gp = await at([20.5, 30.5, 20.5]);
  await hoverTo(gp);
  // The plane hidden: its tint shows the overlay's colours too, and this is the march's ghost (over
  // empty bricks, which the brick skip must not skip in the plane's layer).
  const px = await E(`(() => { const v = document.getElementById('view').getBoundingClientRect(), s0 = __editor.screenOf([20.5, 30.5, 20.5]), s1 = __editor.screenOf([21.5, 30.5, 20.5]);
    __editor.state.showPlane = false; const out = [__editor.pixel(...s0), __editor.pixel(...s1)]; __editor.state.showPlane = true; return out; })()`);
  check(px[0][2] > px[0][0] + 60 && px[0][2] > px[0][1] + 40 && px[1][1] > px[1][0] + 60 && px[1][1] > px[1][2] + 60, `the ghost in the brush's own colours (${JSON.stringify(px)})`);
  // F3: Replace writes the brush's air too. A 2 × 1 brush (a cell, then air) over two painted cells.
  await E(`(async () => { const P = await import('./paint-core.js'); const N = 64, c = new Uint32Array(N ** 3);
    c[10 + N * (5 + N * 9)] = c[11 + N * (5 + N * 9)] = P.cellRgb(9, 9, 9); __editor.newGrid(N, c); __editor.setPlane(1, 5);
    __editor.setCustom(P.placeHandle(P.createBrush(2, 1, Uint32Array.of(P.cellRgb(200, 100, 50), 0)), 'tl')); __editor.setTool('brush'); return 1; })()`);
  await key('F3', 'F3', 114);
  const rp = await at([10.5, 5.5, 9.5]);
  await hoverTo(rp); await mouse('mousePressed', rp); await mouse('mouseReleased', rp);
  check(await E(`(async () => { const P = await import('./paint-core.js'), g = __editor.grid, N = 64; return __editor.state.mode === 'replace' && g.cells[10 + N * (5 + N * 9)] === P.cellRgb(200, 100, 50) && g.cells[11 + N * (5 + N * 9)] === 0; })()`), 'F3 Replace writes the brush\'s air');
  await key('F1', 'F1', 112);
  // A right-drag with B cuts: the brush is the rectangle, and the rectangle is air.
  await E(`(() => { const N = 64, c = new Uint32Array(N ** 3); for (let x = 20; x < 30; x++) for (let z = 20; z < 30; z++) c[x + N * (5 + N * z)] = (0xff000000 | x << 3 | z << 11) >>> 0; __editor.newGrid(N, c); __editor.setPlane(1, 5); return 1; })()`);
  await key('b', 'KeyB', 66);
  const c0 = await at([22.5, 5.5, 22.5]), c1 = await at([25.5, 5.5, 24.5]);
  await mouse('mouseMoved', c0, { button: 'none', buttons: 0 });
  await mouse('mousePressed', c0, { button: 'right', buttons: 2 }); await mouse('mouseMoved', c1, { button: 'right', buttons: 2 }); await mouse('mouseReleased', c1, { button: 'right', buttons: 0 });
  const cut = await E(`(() => { const g = __editor.grid, N = 64, b = __editor.brush; let air = 0; for (let x = 22; x <= 25; x++) for (let z = 22; z <= 24; z++) if (!g.cells[x + N * (5 + N * z)]) air++;
    return { air, b: b && [b.w, b.h, b.px.every(v => v)], count: g.count }; })()`);
  check(cut.air === 12 && cut.b && cut.b[0] === 4 && cut.b[1] === 3 && cut.b[2] && cut.count === 88, `a right-drag with B cuts (${JSON.stringify(cut)})`);

  // DPaint's right button: the brush erases. The cut 4 × 3 brush (all solid), right-clicked at (27, 27): its shape is air.
  const r0 = await at([27.5, 5.5, 27.5]);
  await mouse('mouseMoved', r0, { button: 'none', buttons: 0 });
  await mouse('mousePressed', r0, { button: 'right', buttons: 2 }); await mouse('mouseReleased', r0, { button: 'right', buttons: 0 });
  const er = await E(`(async () => { const P = await import('./paint-core.js'), g = __editor.grid, N = 64, b = __editor.brush, fp = P.createFootprint(N);
    fp.stamp(27, 27, P.brushStamp(b, __editor.plane, 'matte'));
    const air = fp.cells.filter(([u, v]) => !g.cells[u + N * (5 + N * v)]).length;
    return { air, n: fp.cells.length, count: g.count }; })()`);
  check(er.n === 12 && er.air === 12 && er.count === 88 - 12, `a right-click erases the brush's shape (${JSON.stringify(er)})`);
  // A right-drag with the built-in brush (size 3) along a row erases the stamp along it, as the left paints it.
  await E(`(() => { __editor.setCustom(null); __editor.setSize(3); return 1; })()`);
  const q0 = await at([21.5, 5.5, 21.5]), q1 = await at([28.5, 5.5, 21.5]);
  await mouse('mouseMoved', q0, { button: 'none', buttons: 0 });
  await mouse('mousePressed', q0, { button: 'right', buttons: 2 }); await mouse('mouseMoved', q1, { button: 'right', buttons: 2 }); await mouse('mouseReleased', q1, { button: 'right', buttons: 0 });
  const row = await E(`(async () => { const P = await import('./paint-core.js'), g = __editor.grid, N = 64, fp = P.createFootprint(N); P.strokeLine(fp, 21, 21, 28, 21, P.stampOf(3, true));
    return { solid: fp.cells.filter(([u, v]) => g.cells[u + N * (5 + N * v)]).length, count: g.count }; })()`);
  check(row.solid === 0 && row.count < 76, `a right-drag erases along the line (${JSON.stringify(row)})`);
  // Off the plane the right button still orbits.
  const yaw0 = await E('__editor.cam.yaw'), off = [view[0] + 20, view[1] + 20], off1 = [view[0] + 120, view[1] + 20];
  await mouse('mouseMoved', off, { button: 'none', buttons: 0 });
  await mouse('mousePressed', off, { button: 'right', buttons: 2 }); await mouse('mouseMoved', off1, { button: 'right', buttons: 2 }); await mouse('mouseReleased', off1, { button: 'right', buttons: 0 });
  check(Math.abs(await E('__editor.cam.yaw') - yaw0) > 0.1, 'a right-drag off the plane orbits');

  // ⌘C: the brush on the real clipboard as a PNG whose RGBA is the brush's.
  const mod = process.platform === 'darwin' ? 4 : 2;
  await E(`(async () => { const P = await import('./paint-core.js'), px = new Uint32Array(35); for (let i = 0; i < 35; i++) px[i] = i % 4 ? P.cellRgb(i * 7, 255 - i * 5, (i * 37) & 255) : 0;
    __editor.setCustom(P.createBrush(7, 5, px)); window.__orig = __editor.brush; await navigator.clipboard.writeText(''); return 1; })()`);
  await key('c', 'KeyC', 67, mod);
  const clip = await s.waitFor(`(async () => { const items = await navigator.clipboard.read(); const it = items.find(i => i.types.includes('image/png')); if (!it) return false;
    const bmp = await createImageBitmap(await it.getType('image/png'), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0); const d = ctx.getImageData(0, 0, c.width, c.height).data, want = __editor.brushRGBA();
    return JSON.stringify({ w: c.width, h: c.height, same: want.rgba.every((v, i) => v === d[i]) }); })()`, { timeout: 10000, label: 'the PNG on the clipboard' });
  check(JSON.parse(clip).same && JSON.parse(clip).w === 7, `⌘C: the clipboard's PNG is the brush's RGBA (${clip})`);
  // ⌘V, the browser's own paste: the brush back, exactly.
  await key('.', 'Period', 190);
  check(await E('__editor.brush === null'), '. is the built-in brush');
  await s.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: mod, commands: ['paste'] });
  await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: mod });
  const pasted = await s.waitFor(`__editor.brush && JSON.stringify({ same: __editor.brush.w === __orig.w && __editor.brush.h === __orig.h && __editor.brush.px.every((v, i) => v === __orig.px[i]) })`, { timeout: 10000, label: 'the pasted brush' }).catch(() => '{"same":false}');
  check(JSON.parse(pasted).same, '⌘V: the copied brush comes back exactly');
  // ⇧⌘C: the whole layer, N × N, as the slice panel shows it.
  await E(`navigator.clipboard.writeText('').then(() => 1)`);
  await key('C', 'KeyC', 67, mod | 8);
  const layer = await s.waitFor(`(async () => { const items = await navigator.clipboard.read(); const it = items.find(i => i.types.includes('image/png')); if (!it) return false;
    const P = await import('./paint-core.js'), bmp = await createImageBitmap(await it.getType('image/png'), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    if (bmp.width !== 64) return false;
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, 64, 64).data, want = P.brushToRGBA(P.pickUp(__editor.grid, __editor.plane, 0, 0, 63, 63));
    return JSON.stringify({ same: want.every((v, i) => v === d[i]) }); })()`, { timeout: 10000, label: 'the layer on the clipboard' }).catch(() => '{"same":false}');
  check(JSON.parse(layer).same, `⇧⌘C: the whole layer as an N × N image (the page said: ${await E("document.getElementById('toast').textContent")})`);
  // A PNG from elsewhere: alpha 200 a voxel, alpha 100 air.
  await E(`(async () => { const c = document.createElement('canvas'); c.width = 2; c.height = 1; const ctx = c.getContext('2d');
    ctx.putImageData(new ImageData(Uint8ClampedArray.of(255, 0, 0, 200, 0, 0, 255, 100), 2, 1), 0, 0);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); __editor.setCustom(null); return 1; })()`);
  await s.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: mod, commands: ['paste'] });
  await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: mod });
  const alpha = await s.waitFor(`__editor.brush && JSON.stringify([__editor.brush.w, !!__editor.brush.px[0], !!__editor.brush.px[1]])`, { timeout: 10000, label: 'the PNG with alpha' }).catch(() => 'null');
  check(alpha === '[2,true,false]', `alpha 200 a voxel, 100 air (${alpha})`);
  check(await E('__editor.render()') === 0, 'a GL error after the brush');
}

test('the page: painting, undo, the GPU and CPU rays agree, the keys, the slice views', { skip, timeout: 180000 }, async () => {
  await load(PAGE);
  const fails = await probe();
  assert.deepEqual(fails, []);
  assert.deepEqual(errors, []);
});

test('saving and opening through the real button and file input', { skip, timeout: 120000 }, async () => {
  await load(PAGE);
  const s = browser.session, dir = mkdtempSync(join(tmpdir(), 'editor-save-'));
  try {
    await s.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
    await s.evaluate(`(async () => {
      const P = await import('./paint-core.js'), N = 64, c = new Uint32Array(N ** 3);
      for (let z = 0; z < N; z++) for (let y = 0; y < 20; y++) for (let x = 0; x < N; x++) if ((x * 7 + y * 13 + z * 3) % 11 < 3 || y < 2) c[x + N * (y + N * z)] = P.cellRgb(x * 4, y * 12, z * 4);
      __editor.newGrid(N, c); __editor.download = true; return 1; })()`);
    const b = await s.evaluate(`(() => { const e = document.getElementById('save'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    for (const type of ['mousePressed', 'mouseReleased']) await s.send('Input.dispatchMouseEvent', { type, x: b[0], y: b[1], button: 'left', clickCount: 1 });
    const saved = join(dir, 'editor-64.vdag');
    for (let i = 0; i < 100 && !(existsSync(saved) && !readdirSync(dir).some(f => f.endsWith('.crdownload'))); i++) await sleep(100);
    assert.ok(existsSync(saved), `the save downloads editor-64.vdag (${readdirSync(dir)})`);
    const o = await openGrid(readFileSync(saved));
    const page = await s.evaluate(`({ hash: __editor.hash(), count: __editor.grid.count, cam: __editor.cam })`);
    assert.equal(o.saved, true);
    assert.equal(fnv(o.grid.cells), page.hash, 'the file is the page\'s grid cell for cell');
    assert.equal(o.grid.count, page.count);
    assert.ok(Math.abs(o.view.yaw - page.cam.yaw) < 1e-12 && Math.abs(o.view.pitch - page.cam.pitch) < 1e-12, 'the view is the camera\'s');

    // A grid written in Node, opened through the real file input.
    const g = createGrid(32);
    for (let i = 0; i < 4000; i++){ const x = (i * 7) % 32, y = (i * 13) % 9, z = (i * 5) % 32; writeCell(g, indexOf(32, x, y, z), cellRgb(i & 255, 100, 255 - (i & 255))); }
    const file = join(dir, 'node-grid.vdag');
    writeFileSync(file, await writeGrid(g));
    const { root: doc } = await s.send('DOM.getDocument');
    const { nodeId } = await s.send('DOM.querySelector', { nodeId: doc.nodeId, selector: '#fileInput' });
    await s.send('DOM.setFileInputFiles', { nodeId, files: [file] });
    await s.waitFor(`(__editor.opened && __editor.opened.file === 'node-grid.vdag') || __editor.openError`, { timeout: 20000, label: 'the file to open' });
    assert.equal(await s.evaluate('__editor.openError ?? null'), null);
    const after = await s.evaluate(`({ hash: __editor.hash(), N: __editor.grid.N, count: __editor.grid.count, err: __editor.render() })`);
    assert.equal(after.N, 32);
    assert.equal(after.hash, fnv(g.cells), 'the page\'s grid is the file\'s cell for cell');
    assert.equal(after.count, g.count);
    assert.equal(after.err, 0);
    assert.deepEqual(errors, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/* The point of .vdag: a painting opens in the stream viewer as a world, named,
   with its baked colours, its voxels and the editor's view. */
test('a saved painting opens in the stream viewer', { skip, timeout: 120000 }, async () => {
  const s = browser.session, dir = mkdtempSync(join(tmpdir(), 'editor-viewer-'));
  try {
    const N = 64, g = createGrid(N);
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      if (y < 3) writeCell(g, indexOf(N, x, y, z), cellRgb(80, 160, 70));
      else if ((x - 38) ** 2 + (y - 22) ** 2 + (z - 26) ** 2 < 144) writeCell(g, indexOf(N, x, y, z), cellRgb(230, 80, 60));
    }
    const file = join(dir, 'painting.vdag');
    writeFileSync(file, await writeGrid(g, { view: { eye: [110, 60, 110], yaw: -2.4, pitch: -0.4 } }));
    errors.length = 0;
    await s.send('Page.navigate', { url: `${server.origin}/stream-viewer.html?world=row:146&depth=6&workers=2` });
    await s.waitFor(`!!window.__stream && !!window.fileSelftest`, { timeout: 60000, label: 'the stream viewer to boot' });
    const { root: doc } = await s.send('DOM.getDocument');
    const { nodeId } = await s.send('DOM.querySelector', { nodeId: doc.nodeId, selector: '#fileInput' });
    await s.send('DOM.setFileInputFiles', { nodeId, files: [file] });
    const hud = await s.waitFor(`(() => { const t = document.getElementById('hud')?.textContent ?? ''; return /painting\\.vdag/.test(t) && t; })()`, { timeout: 30000, label: 'the painting in the viewer' });
    assert.match(hud, /editor 64³\s+D=6/);
    assert.match(hud, /baked colour from the file/);
    assert.match(hud, new RegExp(`painting\\.vdag, ${(g.count / 1000).toFixed(1)}K voxels`));
    assert.match(hud, /eye 110, 60, 110/);
    assert.deepEqual(errors, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/* Mutants of the page's wiring. Each text must occur exactly once in index.html. */
const PAGE_MUTANTS = [
  ['shader cut-away', 'bool hidden(ivec3 c){ return uCut == 1 && float(along(c) - uK) * uCutSide > 0.0; }', 'bool hidden(ivec3 c){ return uCut == 1 && float(along(c) - uK) * uCutSide >= 0.0; }'],
  // (round for floor in the shader's entry cell is not here: the march puts itself right at the
  // next cell boundary on that axis, so only a voxel on the cube's face could show it. Node's raycast
  // mutant holds the CPU's entry; README, "Tests".)
  ['cut side uniform', 'gl.uniform1f(u.uCutSide, cutSide(plane, eye));', 'gl.uniform1f(u.uCutSide, -cutSide(plane, eye));'],
  ['march length', 'if (i > 3 * uN + 3 || outside(c)) break;', 'if (i > uN || outside(c)) break;'],
  // The brick skip (docs/editor-speed.md). (Not here: the 4³ level turned off, which is only slower.)
  ['brick ghost layer', 'emC = texelFetch(uOccC, bC, 0).r < 0.5 && !(uGhost == 1 && along(bC) == (uK >> CS));', 'emC = texelFetch(uOccC, bC, 0).r < 0.5;'],
  ['brick exit carry', 'c = axis == 0 ? ivec3(e.x, f.y, f.z) : axis == 1 ? ivec3(f.x, e.y, f.z) : ivec3(f.x, f.y, e.z);', 'c = f;'],
  ['brick exit face', 'vec3 tb = (vec3(lo + hb + hb * st) - ro) * inv;', 'vec3 tb = (vec3(lo + 2 * hb) - ro) * inv;'],
  ['occupancy upload', 'gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, blo[2]);', 'gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, blo[1]);'],
  ['coarse unit', 'gl.uniform1i(u.uOccC, 3);', 'gl.uniform1i(u.uOccC, 2);'],
  ['partial upload', 'gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, d.lo[2]);', 'gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, d.lo[1]);'],
  ['slice flip', 'return [u, flipV() ? N - 1 - row : row];', 'return [u, row];'],
  ['pick-up corners', 'const b = pickUp(grid, plane, d.anchor[0], d.anchor[1], d.cur[0], d.cur[1], state.handleMode);', 'const b = pickUp(grid, plane, d.anchor[0], d.anchor[1], d.cur[1], d.cur[0], state.handleMode);'],
  ['transform keys', 'const f = { x: flipX, y: flipY, z: rotate,', 'const f = { x: flipY, y: flipX, z: rotate,'],
  ['stamp memo', 'const key = [state.custom, imageFlip(plane), state.mode, state.size, state.round];', 'const key = [state.custom, state.mode, state.size, state.round];'],
  ['ghost colour', "overlay[c[0] + N * c[1]] = select ? OV_SELECT : erase ? OV_AIR : ((c.length > 2 ? c[2] : state.colour) || OV_AIR);", "overlay[c[0] + N * c[1]] = select ? OV_SELECT : erase ? OV_AIR : (state.colour || OV_AIR);"],
  ['replace key', "setMode(['matte', 'color', 'replace'][Number(k[1]) - 1]);", "setMode(['matte', 'color', 'matte'][Number(k[1]) - 1]);"],
  ['cut', 'if (d.cut){ const s = createStroke(grid);', 'if (false){ const s = createStroke(grid);'],
  ['right erases', "const opFor = ev => ev.button === 2 ? 'erase' : opOf();", 'const opFor = ev => opOf();'],
  ['right drag op', 'uv[0], uv[1]), drag.op);', 'uv[0], uv[1]), opOf());'],
  ['depth dir', 'const depthDir = () => -cutSide(plane, eyeOf());', 'const depthDir = () => cutSide(plane, eyeOf());'],
  ['extrude keys', 'if (ev.altKey && ev.shiftKey) extrude(Math.sign(s));', 'if (ev.altKey && ev.shiftKey) extrude(-Math.sign(s));'],
  ['swatch unsnapped', 'const h = hexOf(cellOfHex(h0)), b = document.createElement(\'button\');', 'const h = h0, b = document.createElement(\'button\');'],
  ['right routing', 'const right = rightUses(ev) && !spaceHeld;', "const right = state.tool === 'pickup' && ev.button === 2 && !spaceHeld;"],
  ['copy what', 'const b = layer || !state.custom ? layerBrush() : state.custom, what', 'const b = layerBrush(), what'],
  ['paste threshold', 'ctx.getImageData(0, 0, c.width, c.height).data, 128, state.handleMode)', 'ctx.getImageData(0, 0, c.width, c.height).data, 1, state.handleMode)'],
  ['pointer ray', 'y = 1 - 2 * py / rect.height', 'y = 1 - 2 * py / rect.width'],
  ['drag gaps', 'brushCells(drag.last[0], drag.last[1], uv[0], uv[1])', 'brushCells(uv[0], uv[1], uv[0], uv[1])'],
  ['undo keys', "if (l === 'z'){ ev.preventDefault(); ev.shiftKey ? redo() : undo(); }", "if (l === 'z'){ ev.preventDefault(); ev.shiftKey ? undo() : redo(); }"],
  ['axis pivot', 'setPlane(axis, at ? at[axis] : plane.k);', 'setPlane(axis, plane.k);'],
  ['face key', "if (h){ const p = planeOfFace(h, ev.shiftKey); setPlane(p.axis, p.k); } else toast('Point at a voxel face first');", "if (h){ const p = planeOfFace(h, !ev.shiftKey); setPlane(p.axis, p.k); } else toast('Point at a voxel face first');"],
];

test('every mutant of the page is caught', { skip, timeout: 900000 }, async t => {
  const src = readFileSync(join(REPO_ROOT, PAGE), 'utf8');
  for (const [k, [name, from, to]] of PAGE_MUTANTS.entries()){
    assert.equal(src.split(from).length, 2, `mutant ${name}: its text must occur exactly once in the page`);
    const rel = `editor/mutant-editor-${k}.html`, file = join(REPO_ROOT, rel);
    writeFileSync(file, src.replace(from, to));
    try {
      await load(rel);
      const fails = await probe();
      assert.ok(fails.length, `mutant ${name} survived`);
      t.diagnostic(`mutant ${name}: ${fails[0]}`);
    } finally { rmSync(file, { force: true }); }
  }
});
