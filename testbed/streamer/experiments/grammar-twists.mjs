/* Strut-like candidates for the twisting lattice: grammar-findings.md §7
   Q2, read in §8. A sketch to pick from before step 2, not a results doc.

   Why the thread was a thread: a turn shows only where the copy has no
   rotation that absorbs it (a turned cube is the cube), so the twist's
   rule set had to be asymmetric, and a chiral path of ten cells was the
   first asymmetric set that came to hand. A lattice of struts is the
   opposite: the cube frame (··EV) and the jungle gym (the 4³ grid's three
   central 2×2 bars) are kept by all 48 elements of Oh, so turning their
   copies changes no voxel. The candidates here keep as much of a frame as
   can be kept while no rotation keeps what's left.

   Both families are twelve struts on the 4³ grid of quarter cells: the
   frame's along the cube's edges ((a, b) ∈ {0, 3}² across each axis), the
   jungle gym's through the middle ((a, b) ∈ {1, 2}²). The two are the same
   twelve objects to Oh, so they have the same subsets up to symmetry. Over
   all 4,096 subsets (search below, `--search`), the fullest that no
   rotation keeps has ten struts, and its only symmetry is a mirror; a
   mirror isn't a turn, so it absorbs none. With nine there are sets with
   no symmetry at all, and the three-fold pinwheel, kept by the six
   rotations of D3.

   The turns. Each cell on one strut is turned a quarter about that strut's
   axis, as the thread's copies are about their edge's. A joint (a cell
   where the full set's struts cross: the frame's corners, the jungle gym's
   central 2³) isn't turned. So one level holds turned and unturned copies,
   both parities of quarter turns, and a level can reach all 24 rotations,
   where the thread, whose copies are all turned, reaches 12 (findings §4).
   Each candidate has its control, the same cells without the turns.

   node experiments/grammar-twists.mjs [--D=20] [--check=6] [--pic=4,6]
        [--search]
   Prints the tables findings §8 quotes and writes
   docs/images/grammar-twists.png: a row for each candidate and the thread,
   at each --pic depth the twisted world and then its control, ray cast
   through the DAG. --search prints the subset census and writes nothing.
   Build times are reported, so run it on an idle machine. */
import { writeFileSync } from 'node:fs';
import { createStore, createClasses, applyG, OH48, FIRST_NODE } from '../dag-core.js';
import { validate, buildGrammar, oracleOf, grammarByName, strutCells, strutRules, FRAME, GYM } from '../grammar-core.js';
import { levels, render, timeBuild } from './grammar-sharing.mjs';

const key = c => c.join(',');

/* ---- struts, cells and their symmetry ---------------------------------------
   A strut [ax, a, b] is four cells (grammar-core's strutCells); FRAME and GYM
   are the two families of twelve, and strutRules the turns (both moved into
   grammar-core.js when frame10 joined the catalogue, step 2). */
const parse = s => s.split(' ').map(w => [...w].map(Number));

// Oh acts on a cell about the grid's centre: doubled, the centre is (3, 3, 3).
const turnCell = (c, e) => applyG(c.map(v => 2 * v - 3), e).map(v => (v + 3) / 2);
const det = e => {
  const [a, b, c] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => applyG(v, e));
  return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
};
/* The elements of Oh that keep a cell set, as [rotations, others]. */
export function cellStab(cells){
  const S = new Set(cells.map(key)), out = [0, 0];
  for (let e = 0; e < 48; e++) if (cells.every(c => S.has(key(turnCell(c, e))))) out[det(e) > 0 ? 0 : 1]++;
  return out;
}
function faceConnected(cells){
  const S = new Set(cells.map(key)), seen = new Set([key(cells[0])]), st = [cells[0]];
  while (st.length){
    const c = st.pop();
    for (let a = 0; a < 3; a++) for (const d of [1, -1]){ const n = c.slice(); n[a] += d; const k = key(n); if (S.has(k) && !seen.has(k)){ seen.add(k); st.push(n); } }
  }
  return seen.size === cells.length;
}

/* A grammar from a subset of a family's struts, turned (each strut cell a
   quarter about its axis, joints not) or not: its control. */
export const strutGrammar = (name, family, struts, turned) =>
  ({ name, axiom: 'A', grid: 2, symbols: { A: { rules: strutRules(family, struts, turned) } } });

/* The candidates, from --search's census: the two ten-strut sets are the
   first it lists kept by a mirror alone (1 + 1); the pinwheel is one of
   its eight nine-edge sets kept by D3 (6 + 0). It lacks the x edge at
   (y, z) = (0, 3), the y edge at (z, x) = (0, 3) and the z edge at
   (x, y) = (0, 3), which a third of a turn about the diagonal from
   (0, 0, 0) to (3, 3, 3) carries one to the next. */
export const CANDIDATES = [
  { name: 'frame10', family: FRAME, struts: parse('000 003 030 033 100 103 130 200 203 230'),
    what: 'the cube frame less two edges (y and z at the corner (3, 3, 3)), the fullest frame no rotation keeps; one mirror' },
  { name: 'gym10', family: GYM, struts: parse('011 012 021 022 111 112 121 211 212 221'),
    what: 'the jungle gym (three central bars, each four rods) less two rods (y and z through the cell (2, 2, 2)), the fullest no rotation keeps; one mirror' },
  { name: 'pinwheel9', family: FRAME, struts: parse('000 030 033 100 130 133 200 230 233'),
    what: 'the cube frame less three edges in a pinwheel about a body diagonal, kept by D3\'s six rotations' },
];
export const candidateGrammars = () => CANDIDATES.flatMap(c => [
  { ...strutGrammar(c.name, c.family, c.struts, true), control: c.name + '0' },
  { ...strutGrammar(c.name + '0', c.family, c.struts, false), control: null },
]);

/* ---- the census of subsets ----------------------------------------------------- */
function search(){
  for (const [label, fam] of [['frame (edges)', FRAME], ['jungle gym (central rods)', GYM]]){
    const tally = new Map();
    for (let m = 1; m < 4096; m++){
      const S = fam.filter((_, i) => m >> i & 1), cells = new Map();
      for (const s of S) for (const c of strutCells(s)) cells.set(key(c), c);
      const cs = [...cells.values()];
      if (new Set(S.map(s => s[0])).size < 3 || !faceConnected(cs)) continue;
      const [p, i] = cellStab(cs), k = `${S.length}|${p}+${i}`;
      if (!tally.has(k)) tally.set(k, { n: 0, ex: S.map(s => s.join('')).join(' ') });
      tally.get(k).n++;
    }
    console.log(`\n${label}: connected subsets using all three axes, by struts and stabilizer (rotations + others)\n`);
    console.log('| struts | stabilizer | subsets | first |\n|---|---|---|---|');
    for (const [k, v] of [...tally].sort((a, b) => b[0].split('|')[0] - a[0].split('|')[0] || a[0].localeCompare(b[0])))
      if (+k.split('|')[0] >= 9) console.log(`| ${k.split('|')[0]} | ${k.split('|')[1]} | ${v.n} | ${v.ex} |`);
  }
}

/* ---- the measurement ----------------------------------------------------------- */
const sum = a => a.reduce((s, x) => s + x, 0);
function measure(g, D){
  const V = validate(g), s = createStore(), b = buildGrammar(s, V, D), L = levels(s, b.root, D), C = createClasses(s, OH48);
  const cls = Array.from({ length: D + 1 }, () => new Set());
  for (const id of L.ids) cls[s.levelOf(id)].add(C.cls(id));
  return { store: s, root: b.root, dag: L.dag, oh: cls.map(x => x.size), stab: b.root >= FIRST_NODE ? C.stabOfNode(b.root) : null, situations: b.situations, voxels: L.voxels };
}

if (import.meta.url === `file://${process.argv[1]}`){
  const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  if (process.argv.includes('--search')){ search(); process.exit(0); }
  const Dmax = +(arg('D') || 20), Dcheck = +(arg('check') || 6), pics = (arg('pic') || '4,6').split(',').map(Number);
  const thread = { ...grammarByName('twist'), name: 'thread', control: 'twist0' }, t0 = { ...grammarByName('twist0'), control: null };
  const all = [...candidateGrammars(), thread, t0], byName = Object.fromEntries(all.map(g => [g.name, g]));
  const rows = [], tiles = [];
  for (const g of all){
    const V = validate(g), cells = V.syms[0].rules.map(r => r.off);
    // The memo against the oracle, as grammar-sharing.mjs checks the catalogue.
    for (let D = 2; D <= Dcheck; D += 2){
      const s = createStore(), R = 2 ** D, occ = new Uint8Array(R ** 3), O = oracleOf(V, D);
      for (let z = 0, i = 0; z < R; z++) for (let y = 0; y < R; y++) for (let x = 0; x < R; x++, i++) occ[i] = O(x, y, z);
      if (s.fromDense(occ, R).root !== buildGrammar(s, V, D).root) throw new Error(`${g.name}: memo ≠ oracle at D = ${D}`);
    }
    const runs = {};
    for (const D of [12, 14, 16, 18, Dmax]) runs[D] = measure(g, D);
    const top = runs[Dmax];
    rows.push({ g, cells: cells.length, dim: Math.log(cells.length) / Math.log(4), cstab: cellStab(cells), top, runs, ms: timeBuild(V, Dmax) });
    console.error(`${g.name}: done`);
  }
  const R = Object.fromEntries(rows.map(r => [r.g.name, r]));
  // A row of pictures a candidate: at each --pic depth, the twisted world and its control.
  for (const r of rows) if (r.g.control) for (const D of pics) for (const g of [r.g, byName[r.g.control]]){
    const m = measure(g, D);
    tiles.push(render(m.store, m.root, D, 300));
  }
  // A copy level and the octant level above it, deep enough that every turn
  // a level can reach is reached (the frames need four grammar levels: 1, 4,
  // 11, 20, then 24 at a copy level, counted from the top).
  const mid = 6;
  console.log(`\nThe candidates and their controls, memo = oracle at even D ≤ ${Dcheck}. Per level at D = ${Dmax}: a copy level (${mid}) and the octant level above it (${mid + 1}).\n`);
  console.log('| grammar | cells | dim | cells kept by | root stab | DAG: copy, octant level | Oh: copy, octant | DAG ÷ Oh, copy level | + per two levels | DAG at D = ' + Dmax + ' | situations | build |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows){
    const t = r.top, step = sum(r.runs[Dmax].dag) - sum(r.runs[Dmax - 2].dag), step2 = sum(r.runs[Dmax - 2].dag) - sum(r.runs[Dmax - 4].dag);
    console.log(`| ${r.g.name} | ${r.cells} | ${r.dim.toFixed(2)} | ${r.cstab[0]} + ${r.cstab[1]} | ${t.stab} | ${t.dag[mid]}, ${t.dag[mid + 1]} | ${t.oh[mid]}, ${t.oh[mid + 1]} | ${(t.dag[mid] / t.oh[mid]).toFixed(0)} | +${step}${step === step2 ? '' : ` (+${step2} before)`} | ${sum(t.dag)} | ${t.situations} | ${r.ms.toFixed(1)} ms |`);
  }
  console.log(`\nAgainst the control (no turns), whole DAG and Oh classes:\n`);
  console.log('| grammar | D | DAG ÷ control | Oh ÷ control |');
  console.log('|---|---|---|---|');
  for (const r of rows) if (r.g.control){
    const c = R[r.g.control];
    for (const D of [12, 16, Dmax]) console.log(`| ${r.g.name} | ${D} | ${(sum(r.runs[D].dag) / sum(c.runs[D].dag)).toFixed(2)} | ${(sum(r.runs[D].oh) / sum(c.runs[D].oh)).toFixed(2)} |`);
  }
  const { png } = await import('./dataprism.mjs');
  const W = 300, COLS = 2 * pics.length, nrows = Math.ceil(tiles.length / COLS), img = new Uint8Array(3 * COLS * W * nrows * W).fill(24);
  tiles.forEach((t, n) => { for (let y = 0; y < W; y++) img.set(t.subarray(3 * W * y, 3 * W * (y + 1)), 3 * (((n / COLS | 0) * W + y) * COLS * W + (n % COLS) * W)); });
  writeFileSync(new URL('../docs/images/grammar-twists.png', import.meta.url), png(COLS * W, nrows * W, img));
  console.error('wrote docs/images/grammar-twists.png');
}
