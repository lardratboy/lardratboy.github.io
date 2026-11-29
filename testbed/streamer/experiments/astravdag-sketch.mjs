/* What Timberfield's transforms and per-tile tables buy (docs/astravdag.md).
     node experiments/astravdag-sketch.mjs [path/to/tsvdag]   (default ../../openai/tsvdag)

   Timberfield (another assistant's take on a transform-aware SVDAG) interns
   each 128 × 384 × 128 tile in its own table. A reference carries one of
   four quarter turns about Y and, at 2³ bricks only, an XOR shift on axes
   where every filled cell sits in one half. Each node also keeps a 32-byte
   `normal` table (one byte for each of its 32 transforms) that traversal
   reads on every child step, so a node costs 64 bytes, not 32.

   The sketch copies their src/ to a temporary folder and changes dag.js in
   two places, so that the number of turns and whether shifts are allowed
   are read from globals. With 4 turns and shifts on, the copy builds what
   theirs builds (the first row, checked by node count against an unpatched
   import). Then, over 48 surface tiles and 96 underground ones:

     - nodes with transforms on, turns only, shifts only, and neither;
     - bytes: 64 a node with transforms, 32 without (with no transforms the
       normal table has nothing to say, so a plain build needn't keep it);
     - nodes when every tile is interned into one shared table instead.

   Exact counts; no timing. A sketch: prints only, nothing imports it. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(process.argv[2] ?? path.join(here, '../../../openai/tsvdag'));
if (!fs.existsSync(path.join(repo, 'src/dag.js'))){
  console.log(`no tsvdag at ${repo}; usage: node experiments/astravdag-sketch.mjs path/to/tsvdag`);
  process.exit(0);
}

// The copy, with the two edits. Each must match exactly once, or their file
// has moved on and the sketch says so rather than measuring something else.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'astravdag-'));
fs.cpSync(path.join(repo, 'src'), path.join(tmp, 'src'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
const dagPath = path.join(tmp, 'src/dag.js');
let dag = fs.readFileSync(dagPath, 'utf8');
for (const [from, to] of [
  ['for (let r = 0; r < 4; r++) {\n      const movable', 'for (let r = 0; r < globalThis.TSV_TURNS; r++) {\n      const movable'],
  ['if (shift & ~movable) continue;', 'if ((shift & ~movable) || (shift && !globalThis.TSV_SHIFT)) continue;'],
]){
  if (dag.split(from).length !== 2) throw new Error(`dag.js changed: "${from.split('\n')[0]}" isn't there exactly once`);
  dag = dag.replace(from, to);
}
fs.writeFileSync(dagPath, dag);

const load = async dir => ({
  ...(await import(pathToFileURL(path.join(dir, 'src/tile.js')))),
  ...(await import(pathToFileURL(path.join(dir, 'src/geology.js')))),
  ...(await import(pathToFileURL(path.join(dir, 'src/dag.js')))),
});
const T = await load(tmp);

const coords = [];
for (let x = -4; x < 4; x++) for (let z = -3; z < 3; z++) coords.push([x, z]);
const surface = () => coords.map(([x, z]) => T.buildTile(T.describe(x, z)));
const underground = () => coords.flatMap(([x, z]) => [-1, -2].map(y => T.geologyTile(T.geology(x, y, z))));
const nodesOf = tiles => tiles.reduce((n, t) => n + t.nodes.length / 8 - 1, 0);

// Every tile's colour and occupancy roots, re-interned into one table.
function shared(tiles){
  const g = new T.Builder();
  for (const t of tiles){
    const seen = new Map();
    const visit = (ref, l) => {
      if (ref <= 0) return ref;
      if (seen.has(ref)) return seen.get(ref);
      const out = g.intern(l, Array.from({ length: 8 }, (_, i) => visit(T.child(t, ref, i), l - 1)));
      seen.set(ref, out); return out;
    };
    t.color.forEach(r => visit(r, 7)); t.geometry.forEach(r => visit(r, 7));
  }
  return g.nodes.length / 8 - 1;
}

const kb = b => (b / 1024).toFixed(0) + ' KB';
const rows = [];
for (const [name, turns, shift] of [['turns + shifts', 4, 1], ['turns only', 4, 0], ['shifts only', 1, 1], ['plain', 1, 0]]){
  globalThis.TSV_TURNS = turns; globalThis.TSV_SHIFT = shift;
  const s = surface(), u = underground(), perNode = turns > 1 || shift ? 64 : 32;
  const sn = nodesOf(s), un = nodesOf(u), ss = shared(s), us = shared(u);
  rows.push({ transforms: name, 'surface nodes': sn, 'surface bytes': kb(sn * perNode), 'surface, one table': ss,
    'underground nodes': un, 'underground bytes': kb(un * perNode), 'underground, one table': us });
}
console.log(`${coords.length} surface tiles (x -4..3, z -3..2), ${coords.length * 2} underground (y -1, -2)`);
console.table(rows);

// The patched copy at full transforms must be their build, node for node.
globalThis.TSV_TURNS = 4; globalThis.TSV_SHIFT = 1;
const theirs = await load(repo);
const check = coords.slice(0, 6).every(([x, z]) =>
  theirs.buildTile(theirs.describe(x, z)).nodes.length === T.buildTile(T.describe(x, z)).nodes.length);
console.log(check ? 'turns + shifts matches the unpatched build on 6 tiles' : 'MISMATCH: the patched copy differs from theirs');
fs.rmSync(tmp, { recursive: true, force: true });
