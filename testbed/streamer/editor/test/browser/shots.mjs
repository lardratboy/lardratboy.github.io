/* The front page's picture of the voxel painter: `node editor/test/browser/shots.mjs`
   paints a small scene through the page's own tools, with real mouse and
   key events (filled rectangles and ellipses, layers carried up with
   Alt+↑), picks up the tree's canopy as a brush (B) and leaves it hovering
   as a ghost over an upright plane. It writes editor/images/editor.jpg at
   1280 × 800, which test/browser/index-shots.mjs copies to index/editor.jpg
   (as destroy/'s picture is its own). An empty editor is an empty cube, so
   a fixed wait on the page would say nothing. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { findChrome, serveStatic, launchChrome, REPO_ROOT } from '../../../test/browser/harness.js';
import { cellOfHex } from '../../paint-core.js';

const server = await serveStatic(), browser = await launchChrome(findChrome()), s = browser.session;
await s.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await s.send('Page.navigate', { url: `${server.origin}/editor/index.html?test=1` });
await s.waitFor('window.__editor && __editor.ready', { timeout: 20000 });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const E = expr => s.evaluate(expr);
const view = await E(`(() => { const r = document.getElementById('view').getBoundingClientRect(); return [r.left, r.top]; })()`);
const at = async p => { const [x, y] = await E(`__editor.screenOf(${JSON.stringify(p)})`); return [x + view[0], y + view[1]]; };
const mouse = (type, [x, y], extra = {}) => s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
const key = async (k, code, vk, modifiers = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await s.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers }); };
const colour = hex => E(`(__editor.useColour(${cellOfHex(hex)}), 1)`);
// A drag on the plane y = k between two cells (x, z), with the current tool.
async function box(k, [x0, z0], [x1, z1]){
  const a = await at([x0 + 0.5, k + 0.5, z0 + 0.5]), b = await at([x1 + 0.5, k + 0.5, z1 + 0.5]);
  await mouse('mouseMoved', a, { button: 'none', buttons: 0 }); await mouse('mousePressed', a); await mouse('mouseMoved', b); await mouse('mouseReleased', b);
}
const plane = k => E(`(__editor.setPlane(1, ${k}), 1)`);
const tool = (t, filled = true) => E(`(() => { __editor.setTool('${t}'); const f = document.getElementById('filled'); if (f.checked !== ${filled}){ f.checked = ${filled}; f.dispatchEvent(new Event('change')); } return 1; })()`);

// The ground, two deep.
await plane(0); await tool('rect'); await colour('#4fa34a');
await box(0, [3, 3], [60, 60]);
await key('ArrowUp', 'ArrowUp', 38, 1);
// On y = 2: the trunk and the house's walls, carried up eight layers by Alt+↑.
await plane(2); await colour('#6e4a2f'); await box(2, [15, 19], [17, 21]);
await tool('rect', false); await E('(__editor.setSize(1), 1)'); await colour('#e8e0c9'); await box(2, [33, 30], [50, 45]);
for (let i = 0; i < 8; i++) await key('ArrowUp', 'ArrowUp', 38, 1);
// The roof, a layer narrower each step; the canopy, ellipses.
await tool('rect');
for (let i = 0; i < 7; i++){ await plane(11 + i); await colour(i % 2 ? '#a8322d' : '#c0392f'); await box(11 + i, [32 + i, 29 + i], [51 - i, 46 - i]); }
await tool('ellipse');
for (const [k, r] of [[11, 5], [12, 7], [13, 8], [14, 8], [15, 7], [16, 6], [17, 4]]){ await plane(k); await colour(k % 2 ? '#2f6b3a' : '#3f8a46'); await box(k, [16 - r, 20 - r], [16 + r, 20 + r]); }
// A door: the eraser, a 3-wide stamp up three layers on the front wall.
await tool('eraser'); await E('(__editor.setSize(2), 1)');
for (const k of [2, 3, 4, 5]){ await plane(k); await box(k, [41, 45], [42, 45]); }
// Pick up the canopy (B) and hold it over the plane z = 54, upright.
await plane(13);
await key('b', 'KeyB', 66);
await box(13, [8, 12], [24, 28]);
await E('(__editor.setPlane(2, 54), __editor.cam.dist = 128, __editor.cam.target[1] = 14, 1)');
await mouse('mouseMoved', await at([44.5, 26.5, 54.5]), { button: 'none', buttons: 0 });
await sleep(3200);   // the pick-up's toast gone
const dir = join(REPO_ROOT, 'editor', 'images');
mkdirSync(dir, { recursive: true });
const { data } = await s.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
writeFileSync(join(dir, 'editor.jpg'), Buffer.from(data, 'base64'));
console.log('wrote editor/images/editor.jpg', JSON.stringify(await E('({ voxels: __editor.grid.count, brush: __editor.brush && [__editor.brush.w, __editor.brush.h] })')));
await browser.close(); await server.close();
