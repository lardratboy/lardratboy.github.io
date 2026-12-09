/* The testbed rows' colour at every level (docs/row-levels-log.md, your call
   2026-12-08: "go with your recommendation, build step 1").

     node experiments/row-levels.mjs                 # ~10 s, writes the pictures
     node experiments/row-levels.mjs --rows=146,142 --L=7 --nopng

   THE QUESTION. A row's colour (colours.js's rowColour) is one cosine palette
   along a diagonal of the whole world, times a ±12% jitter per 4³ block.
   Zoomed in, the view is a sliver of that one gradient, so one hue. The
   grammar's levels colour (grammar-findings §13) gives the copies at every
   scale the same amount of colour; on a row its copies are the aligned 4^k
   blocks (colours.js's rowLevels). This holds the two side by side on rows
   from sparse to 80% full.

   WHAT IT MEASURES, grammar-colour.mjs's panels on a row (imported, the same
   code): for each row at L = 8 (D = 16, the menu's deepest) and each field,
   five zooms on a fixed solid voxel (solidAt, seed 7), a box of side 2^s
   round it, s = 16 down to 8, drawn from above at 256 pixels a side, so
   cells of level s − 8, coloured by chunk-core's own cellAttr (meanDepth 1,
   the 6-bit word), shaded by depth:
     - spread: the drawn cells' colour, RMS distance from their mean (0–255
       an axis): how much colour is in the picture;
     - pop: each drawn cell against the count-weighted mean of its children
       one lod finer, mean and 99th percentile: what a lod change shows;
     - grain: each drawn cell against its drawn neighbour to the right, mean:
       the speckle;
     - µs a sample: the field alone at the deepest zoom's voxels.
   The pictures are docs/images/row-levels-<row>.png, a strip a field (fixed,
   levels), the zooms left to right. */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from './mesh-asset.mjs';
import { createStore, createCounts } from '../dag-core.js';
import { rowColour } from '../colours.js';
import { loadTestbed, rowsOf, automatonOf, AXIS_NAMES } from './testbed-corpus.mjs';
import { panel, solidAt } from './grammar-colour.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), arg = k => { const a = args.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
// The selftest's row (sparse), Oh's, a graph system 80% full, a twisted one 60% full.
const PICK = arg('rows') ? arg('rows').split(',').map(Number) : [146, 142, 100, 61];
const L = arg('L') ? +arg('L') : 8, PICS = !args.includes('--nopng'), N = 256;
const fmt = v => v === null ? '–' : v.toFixed(1);

const tb = loadTestbed(), ROWS = rowsOf(tb);
for (const i of PICK){
  const row = ROWS[i], store = createStore(), a = automatonOf(tb, row.cfgFor(L));
  const { root, D } = store.fromRadix4(L, a.start, a.step, a.accept, a.keyOf), counts = createCounts(store);
  const world = { store, root, D, counts }, P = solidAt(store, root, D);
  const fields = { fixed: rowColour(D), levels: rowColour(D, 'levels') };
  const zooms = [];
  for (let s = D; s >= 8; s -= 2) zooms.push(s);
  const stripW = N * zooms.length, strip = new Uint8Array(stripW * N * Object.keys(fields).length * 3);
  console.log(`## row ${i}, ${AXIS_NAMES[row.axis]}: ${row.label} ${row.depth}, L = ${L} (D = ${D}), ${(counts.of(root) / 8 ** D * 100).toPrecision(3)}% full, the point ${P.join(', ')}\n`);
  console.log(`| field | ${zooms.map(s => `2^${s}`).join(' | ')} | µs a sample |`);
  console.log(`|---|${zooms.map(() => '---:').join('|')}|---:|`);
  const grains = [];
  let r = 0;
  for (const [name, field] of Object.entries(fields)){
    const out = [], gr = [];
    let last = null;
    for (const [zi, s] of zooms.entries()){
      const p = panel(world, field, P, s);
      out.push(`${fmt(p.spread)} / ${fmt(p.popMean)}, ${fmt(p.pop99)}`);
      gr.push(fmt(p.grain));
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 3; c++)
        strip[3 * ((r * N + y) * stripW + zi * N + x) + c] = p.rgb[3 * (y * N + x) + c];
      last = p;
    }
    const pts = last.cells.map(e => [e.x + 0.5, e.y + 0.5, e.z + 0.5]);
    let sink = 0;
    const t0 = performance.now();
    for (let k = 0; k < 20; k++) for (const [x, y, z] of pts) sink ^= field(x, y, z, 0);
    const us = 1000 * (performance.now() - t0) / (20 * pts.length);
    console.log(`| ${name} | ${out.join(' | ')} | ${us.toFixed(2)}${sink === 0.5 ? '' : ''} |`);
    grains.push(`| ${name} | ${gr.join(' | ')} |`);
    r++;
  }
  console.log('\n(each zoom: spread / pop mean, pop 99th percentile; RGB distance, 0–255 an axis)\n');
  console.log(`| grain | ${zooms.map(s => `2^${s}`).join(' | ')} |\n|---|${zooms.map(() => '---:').join('|')}|\n${grains.join('\n')}\n`);
  if (PICS){
    const file = join(ROOT, 'docs', 'images', `row-levels-${i}.png`);
    writeFileSync(file, encodePng(stripW, N * r, strip));
    console.log(`wrote ${file}\n`);
  }
}
