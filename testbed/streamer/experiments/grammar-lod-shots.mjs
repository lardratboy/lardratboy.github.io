/* Porous worlds at lod, as the viewer draws them (docs/cyclicworld.md step 3;
   the readings are docs/grammar-findings.md §10).

     node experiments/grammar-lod-shots.mjs [--D=10] [--only=flake,frame10]

   grammar-lod.mjs measures one uniform lod, orthographic, exactly. This is
   the view: the stream viewer in headless Chrome on the GPU, its cut and its
   lods mixed by distance, its shading and fog, at three views of each
   grammar at D = 10 (at detail 4 the cut splits a chunk closer than four
   of its sides, so the lod in the middle of the frame is about the one named):
     near   halfway to the centre from the opening view (lod 2)
     open   the page's opening view, 1.6 sides from the centre (lod 3)
     far    twice as far out (lod 4)
   under shadow (the viewer's rule), any and adaptive.

   **The reference is lod 0**, locked everywhere (`rule=locked&lock=0`), at
   2× the pixels a side, box-filtered 2 × 2 down in linear light. A finer lod
   isn't a reference: the first try drew two lods finer at 4× the pixels, and
   its any and adaptive versions disagreed by 2× on the thread, because a
   rule's over-fill at a lod (1/alpha, grammar-lod.mjs) doesn't shrink with
   the pixels. Lod 0 has no rule, and a pixel centre's sample of it is an
   unbiased sample of the voxels' coverage, so its mean ink is right however
   it aliases. The check: the 1× and 2× references' ink agree. That's why D
   is 10: lod 0 of the flake at D = 12 would be 484M cubes. The sealed sponge
   has no reference (its silhouette is the box), only its cubes.

   *Ink* is the frame's mean linear luminance above the background's, and a
   picture's ink over the reference's is how much heavier (or lighter) it
   looks: §5.4's "darker and heavier" as one number. The page's background
   and its fog colour are the same, so fog only scales ink, the same for
   every rule.

   Writes docs/images/grammar-lod-<world>-<view>.png: lod 0, shadow, any,
   adaptive, left to right, at half size. Prints a table, and the cubes each
   frame drew. Frame times aren't measured (the cubes are the cost). */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findChrome, serveStatic, launchChrome, REPO_ROOT } from '../test/browser/harness.js';
import { decodePng, encodePng } from './mesh-asset.mjs';

const args = process.argv.slice(2), arg = k => { const a = args.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const D = +(arg('D') || 10), ONLY = arg('only') ? arg('only').split(',') : null;
const WORLDS = ['flake', 'frame', 'frame10', 'twist', 'sponge56'].filter(w => !ONLY || ONLY.includes(w));
const W = 1000, H = 680, UP = 2;
const RULES = ['shadow', 'any', 'adaptive'];

// The page's opening view (stream-viewer.html, the grammar case), and halfway in.
const side = 2 ** D, centre = [0.5, 0.5, 0.5].map(v => v * side), open = [-0.4, 1.3, -0.6].map(v => v * side);
const viewOf = eye => {
  const v = centre.map((c, a) => c - eye[a]);
  return `eye=${eye.map(Math.round).join(',')}&yaw=${Math.atan2(v[0], v[2]).toFixed(4)}&pitch=${Math.atan2(v[1], Math.hypot(v[0], v[2])).toFixed(4)}`;
};
const out = t => open.map((e, a) => centre[a] + t * (e - centre[a]));
const VIEWS = { near: viewOf(out(0.5)), open: viewOf(out(1)), far: viewOf(out(2)) };

const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const LIN = Float64Array.from({ length: 256 }, (_, i) => lin(i));
const srgb = v => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
const BG = [7, 7, 10], BGL = 0.2126 * LIN[7] + 0.7152 * LIN[7] + 0.0722 * LIN[10];

// Linear RGB of a frame, box-filtered by `f` a side.
function linear({ w, h, rgba }, f){
  const ow = Math.floor(w / f), oh = Math.floor(h / f), out = new Float64Array(3 * ow * oh), k = 1 / (f * f);
  for (let y = 0; y < oh * f; y++) for (let x = 0; x < ow * f; x++){
    const i = 4 * (y * w + x), o = 3 * (Math.floor(y / f) * ow + Math.floor(x / f));
    out[o] += LIN[rgba[i]] * k; out[o + 1] += LIN[rgba[i + 1]] * k; out[o + 2] += LIN[rgba[i + 2]] * k;
  }
  return { w: ow, h: oh, px: out };
}
const ink = ({ px }) => { let s = 0; for (let i = 0; i < px.length; i += 3) s += Math.max(0, 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2] - BGL); return s / (px.length / 3); };
// A strip of frames side by side, each halved (box, linear), with a gap.
function strip(frames){
  const half = frames.map(f => { const w = f.w >> 1, h = f.h >> 1, px = new Float64Array(3 * w * h);
    for (let y = 0; y < 2 * h; y++) for (let x = 0; x < 2 * w; x++) for (let c = 0; c < 3; c++) px[3 * ((y >> 1) * w + (x >> 1)) + c] += f.px[3 * (y * f.w + x) + c] / 4;
    return { w, h, px }; });
  const G = 6, w = half.reduce((s, f) => s + f.w, 0) + G * (half.length - 1), h = half[0].h, rgb = new Uint8Array(3 * w * h).fill(40);
  let x0 = 0;
  for (const f of half){
    for (let y = 0; y < h; y++) for (let x = 0; x < f.w; x++) for (let c = 0; c < 3; c++) rgb[3 * (y * w + x0 + x) + c] = srgb(f.px[3 * (y * f.w + x) + c]);
    x0 += f.w + G;
  }
  return encodePng(w, h, rgb);
}

const chrome = findChrome();
if (!chrome){ console.error('no Chrome found'); process.exit(1); }
const server = await serveStatic(), browser = await launchChrome(chrome), s = browser.session;
async function shot(q, scale){
  await s.send('Emulation.setDeviceMetricsOverride', { width: W * scale, height: H * scale, deviceScaleFactor: 1, mobile: false });
  await s.send('Page.navigate', { url: `${server.origin}/stream-viewer.html?${q}&hud=0&quiet` });
  await s.waitFor('window.__stream && window.__stream.cut && window.__stream.missing === 0 && window.__stream.pending === 0 && window.__stream.holes === 0',
                  { timeout: 900000, label: q });
  // The corner's buttons and the frame rate would count as ink (and at half
  // their size in the 2× reference): hide every overlay before the capture.
  await s.evaluate(`(() => { for (const id of ['corner', 'fps', 'tris', 'ctl', 'hud', 'toast']){ const e = document.getElementById(id); if (e) e.style.display = 'none'; } return true; })()`);
  await new Promise(r => setTimeout(r, 1500));
  const { data } = await s.send('Page.captureScreenshot', { format: 'png' });
  const v = await s.evaluate('({ cubes: __stream.view.instances, cut: __stream.cut })');
  return { img: decodePng(Buffer.from(data, 'base64')), ...v };
}

const rows = [];
for (const world of WORLDS) for (const [view, eye] of Object.entries(VIEWS)){
  const base = `world=grammar:${world}&depth=${D}&${eye}`;
  const frames = {}, info = {};
  if (world !== 'sponge56') for (const up of [UP, 1]){
    const r = await shot(`${base}&rule=locked&lock=0&max=8192&cache=4096`, up);
    if (r.cut.capped || r.cut.lods.join() !== '0') throw new Error(`${world} ${view}: the reference isn't all lod 0 (lods ${r.cut.lods}, capped ${r.cut.capped})`);
    frames['ref' + up] = linear(r.img, up); info['ref' + up] = r;
  }
  for (const rule of RULES){
    const r = await shot(`${base}&rule=${rule}`, 1);
    frames[rule] = linear(r.img, 1); info[rule] = r;
  }
  const ref = frames['ref' + UP] ? ink(frames['ref' + UP]) : NaN, ref1 = frames.ref1 ? ink(frames.ref1) : NaN;
  const row = { world, view, ref, refAgree: ref1 / ref, cubes: {}, ratio: {}, refCubes: info['ref' + UP] ? info['ref' + UP].cubes : null };
  row.lods = {};
  for (const rule of RULES){ row.cubes[rule] = info[rule].cubes; row.ratio[rule] = ink(frames[rule]) / ref; row['ink_' + rule] = ink(frames[rule]); row.lods[rule] = info[rule].cut.lods.join(''); }
  rows.push(row);
  const order = (frames['ref' + UP] ? ['ref' + UP] : []).concat(RULES);
  writeFileSync(join(REPO_ROOT, 'docs/images', `grammar-lod-${world}-${view}.png`), strip(order.map(k => frames[k])));
  console.log(JSON.stringify(row));
}
await browser.close(); await server.close();

console.log('\n| world | view | lods in the cut | reference ink (1× ÷ 2×) | shadow ÷ ref | any ÷ ref | adaptive ÷ ref | cubes: shadow, any, adaptive | reference cubes |');
console.log('|---|---|---|---:|---:|---:|---:|---|---:|');
for (const r of rows) console.log(`| ${r.world} | ${r.view} | ${r.lods.shadow} | ${Number.isNaN(r.ref) ? '–' : `${r.ref.toFixed(4)} (${r.refAgree.toFixed(3)})`} | ${r.ratio.shadow.toFixed(2)} | ${r.ratio.any.toFixed(2)} | ${r.ratio.adaptive.toFixed(2)} | ${RULES.map(k => (r.cubes[k] / 1e6).toFixed(2) + 'M').join(', ')} | ${r.refCubes ? (r.refCubes / 1e6).toFixed(2) + 'M' : '–'} |`);
