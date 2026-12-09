/* ================== GRAMMAR CORE (pure) ===============================
   The cyclic grammar world, step 1 (docs/cyclicworld.md): a world that is a
   small set of rewriting rules, built into the DAG at a cost that doesn't
   grow with its size. No DOM, no gl, no Worker, no floats in the build.

   A grammar (plan §2) is a list of symbols, an axiom, and for each symbol a
   body and some rules. A rule { sym, e, off, k } puts a copy of `sym` inside
   its parent: 2^−k of the parent's side, turned by the Oh element `e`
   (dag-core's encoding: Rx = 10, Ry = 44, Rz = 17 are the quarter turns, the
   same codes zoomify's grammars.md used), with its box's low corner at
   `off`, in units of the parent's side ÷ 2^grid, measured in the parent's
   own frame. So a turned parent turns its children's offsets too (the trap
   grammars.md §1 found: the offset is turned by the PARENT, not the child).

   A copy stops and draws its body once it's small. The body is which voxels
   the smallest copy fills: the whole box (a cube body, the default, which
   draws as any other world does), or a pattern of 2^m voxels a side, m ≤ 2,
   for the one grammar whose cross-check needs it (the flake's octahedra,
   your answer to plan §7 Q1). Everything still draws as cubes.

   When does a copy stop? A copy of side 2^n of symbol s expands while
   n ≥ E[s] = max(m_s + 1, max over its rules of k + m_child): only when
   every child it would make is at least its own body's size. Below E[s] it
   draws its body: a cube body fills its box at whatever size it stopped
   (so the 56/64 sponge at an odd D ends on 2³ cubes), and a pattern body
   only at exactly 2^m, or the build throws. One rule for the build and the
   oracle, decided here, in validate(), and nowhere else.

   Integer arithmetic only, the city's and the dungeon's discipline:
   Chrome and Node must build the same world (math-world.md §9.5). Every
   position is a whole voxel. Turns act about a box's centre, which is a
   half voxel when the box is odd, so centres are kept doubled: a box
   [c, c + s) has doubled centre 2c + s, an integer.

   The build (buildGrammar) is fromRadix4's shape with a situation for the
   automaton state: a node's situation is the sorted list of copies that
   cross its box, each as (symbol, turn, corner relative to the box, size).
   Memoize on level | situation; per octant, expand the copies bigger than
   the child, keep those that cross it, recurse; intern the eight. A cycle
   in the grammar (a symbol that names itself) is unrolled to depth D, and
   it shows as a bounded number of situations a level: hash-consing meets
   or beats the memo, as it meets fromRadix4's `states`. The store stays
   acyclic and children-first, as every builder keeps it.

   The oracle (voxelOf) shares nothing with the build but validate() and the
   offset arithmetic `childCentre`. It never forms a situation: it maps the
   voxel's centre down through the copies that hold it, by the INVERSE of
   each turn, until a body answers. The build composes turns forward
   (parent ∘ rule, through MUL); the oracle undoes them one at a time
   (through INV). A composition in the wrong order passes neither check.
   ===================================================================== */

import { applyG, MUL, INV, EMPTY, FULL } from './dag-core.js';

/* The three quarter turns, as Oh elements: Rx sends (x, y, z) to
   (x, −z, y), Ry to (z, y, −x), Rz to (−y, x, z). */
export const RX = 10, RY = 44, RZ = 17;

/* ---- the format and its validator -----------------------------------------
   validate(g) returns the grammar ready to build: symbols numbered in the
   order given, rules with a symbol index, bodies as [lo, hi] masks, and E,
   the size from which each symbol expands. It throws on anything a build
   could get wrong: a size that isn't a power of two below the parent, an
   offset that doesn't land on a voxel when the child is at its body's
   size, a child box that leaves its parent's box, a turn outside Oh, a
   body bit outside 2^m. So everything a grammar makes stays inside the
   root, and every voxel is whole. Body bits are a dense index, x + S·y +
   S²·z with S = 2^m (block-showroom's `occ` layout), not a radix-4 digit.

   A symbol may declare its `outline` (findings Q20 (b)): a whole number b
   such that every voxel a copy of side 2^n draws has its doubled centre q
   (relative to the copy's centre, as the oracle keeps it) within
   |q_x| + |q_y| + |q_z| ≤ 2^n + b, the copy's octahedron. Only the colour
   at every level reads it, to skip a copy that can't hold the point. It's a
   claim about the voxels, so the test holds it to the oracle's, and to be
   the least b that holds (the flake's is −1: three odd numbers never sum to
   the even 2^n; flakecube's is +1, the 2³ cube's corners). */
const isInt = v => Number.isInteger(v);
export function validate(g){
  if (!g || typeof g !== 'object') throw new Error('grammar: not an object');
  const names = Object.keys(g.symbols || {});
  if (!names.length) throw new Error(`grammar ${g.name}: no symbols`);
  if (!(g.axiom in g.symbols)) throw new Error(`grammar ${g.name}: the axiom "${g.axiom}" isn't a symbol`);
  const grid = g.grid;
  if (!isInt(grid) || grid < 1 || grid > 8) throw new Error(`grammar ${g.name}: grid ${grid} isn't 1 to 8`);
  const index = new Map(names.map((n, i) => [n, i]));
  const syms = names.map(name => {
    const s = g.symbols[name], b = s.body || { m: 0, bits: [1, 0] };
    if (!isInt(b.m) || b.m < 0 || b.m > 2) throw new Error(`grammar ${g.name}: ${name}'s body is 2^${b.m}, not 1, 2 or 4 voxels`);
    const n = 8 ** b.m, lo = b.bits[0] >>> 0, hi = b.bits[1] >>> 0;
    if ((n < 32 && lo >>> n) || (n <= 32 && hi)) throw new Error(`grammar ${g.name}: ${name}'s body has bits past its ${n} voxels`);
    if (!lo && !hi) throw new Error(`grammar ${g.name}: ${name}'s body is empty`);
    const cube = n === 64 ? lo === 0xffffffff && hi === 0xffffffff : n === 32 ? lo === 0xffffffff : lo === (2 ** n - 1);
    if (!Array.isArray(s.rules) || !s.rules.length) throw new Error(`grammar ${g.name}: ${name} has no rules`);
    if (s.outline !== undefined && !isInt(s.outline)) throw new Error(`grammar ${g.name}: ${name}'s outline isn't a whole number`);
    return { name, m: b.m, bits: [lo, hi], cube, rules: s.rules, outline: s.outline ?? null };
  });
  for (const s of syms){
    s.rules = s.rules.map((r, i) => {
      const where = `grammar ${g.name}: ${s.name}'s rule ${i}`;
      if (!index.has(r.sym)) throw new Error(`${where} names no symbol "${r.sym}"`);
      if (!isInt(r.e) || r.e < 0 || r.e > 47) throw new Error(`${where}: turn ${r.e} isn't an Oh element`);
      if (!isInt(r.k) || r.k < 1 || r.k > grid) throw new Error(`${where}: size 2^−${r.k} isn't between 2^−1 and the grid's 2^−${grid}`);
      if (!Array.isArray(r.off) || r.off.length !== 3 || !r.off.every(isInt)) throw new Error(`${where}: the offset isn't three whole grid steps`);
      const span = 2 ** (grid - r.k);
      for (const v of r.off) if (v < 0 || v + span > 2 ** grid) throw new Error(`${where}: the copy leaves its parent's box`);
      const c = syms[index.get(r.sym)];
      // The smallest parent this rule fires in is 2^(k + m_child): there the
      // offset is off · 2^(k + m_child − grid) voxels, a whole number only if
      // k + m_child ≥ grid, or the low bits of off are zero.
      const shift = r.k + c.m - grid;
      if (shift < 0 && r.off.some(v => v % 2 ** -shift)) throw new Error(`${where}: the offset lands between voxels when the copy is at its body's size`);
      return { sym: index.get(r.sym), e: r.e, off: r.off.slice(), k: r.k };
    });
  }
  const E = syms.map(s => s.rules.reduce((a, r) => Math.max(a, r.k + syms[r.sym].m), s.m + 1));
  return { name: g.name, grid, axiom: index.get(g.axiom), syms, E };
}

/* The child's doubled centre relative to its parent's centre, in the
   parent's own frame (before the parent's turn), for a parent of side 2^n:
   the box [off · 2^(n − grid), + 2^(n − k)) against the parent's [0, 2^n).
   Shared by the build and the oracle: it is the definition of `off`. */
export function childCentre(V, r, n){
  const s = 2 ** (n - r.k), u = 2 ** (n - V.grid), out = [0, 0, 0];
  for (let a = 0; a < 3; a++) out[a] = 2 * r.off[a] * u + s - 2 ** n;
  return out;
}

const bodyBit = (sym, i) => (i < 32 ? sym.bits[0] >>> i : sym.bits[1] >>> (i - 32)) & 1;

/* ---- the oracle -----------------------------------------------------------
   voxelOf(V, D, x, y, z): is voxel (x, y, z) of the world at depth D solid?
   q is the voxel's centre, doubled, relative to the current copy's centre,
   in that copy's own frame. A copy of side 2^n holds it when every |q| <
   2^n (centres are odd and the box's half-side even, or both 0 at side 1).
   Into a child: subtract its centre, then undo its turn. Plain: it tries
   every rule of every copy that holds the point. oracleOf(V, D) is the
   same with each rule's centre at each size worked out once, since a test
   asks it for every voxel of a 128³ world (6 µs a voxel without, for the
   sponge's 56 rules). */
export function oracleOf(V, D){
  const { inside, axiom } = oracleParts(V, D), R = 2 ** D;
  return (x, y, z) => inside(axiom, D, [2 * x + 1 - R, 2 * y + 1 - R, 2 * z + 1 - R]) ? 1 : 0;
}
/* The oracle's pieces, shared with the colour field (grammarColour): each
   rule's child centre at each size, and inside(symbol, n, q), whether the
   doubled point q is solid in a copy of side 2^n, in that copy's frame. */
export function oracleParts(V, D){
  if (!V.syms) V = validate(V);
  const centres = V.syms.map(s => s.rules.map(r => Array.from({ length: D + 1 }, (_, n) => n >= r.k ? childCentre(V, r, n) : null)));
  const inside = (si, n, q) => {
    const h = 2 ** n;
    if (Math.abs(q[0]) >= h || Math.abs(q[1]) >= h || Math.abs(q[2]) >= h) return false;
    const s = V.syms[si];
    if (n < V.E[si]){
      if (s.cube) return true;
      if (n !== s.m) throw new Error(`grammar ${V.name}: a copy of ${s.name} stops at 2^${n}, its body is 2^${s.m}`);
      const S = 2 ** n, v = q.map(c => (c + S - 1) / 2);
      return bodyBit(s, v[0] + S * (v[1] + S * v[2])) === 1;
    }
    // The box test first (a turn about the centre doesn't move the box): the
    // sponge has 56 rules and a point is in at most a few of them.
    const rules = s.rules, cs = centres[si];
    for (let i = 0; i < rules.length; i++){
      const r = rules[i], c = cs[i][n], a = q[0] - c[0], b = q[1] - c[1], d = q[2] - c[2], hk = 2 ** (n - r.k);
      if (Math.abs(a) >= hk || Math.abs(b) >= hk || Math.abs(d) >= hk) continue;
      if (inside(r.sym, n - r.k, applyG([a, b, d], INV[r.e]))) return true;
    }
    return false;
  };
  return { V, centres, inside, axiom: V.axiom };
}
export const voxelOf = (V, D, x, y, z) => oracleOf(V, D)(x, y, z);

/* The children of copy c (not stopped), in the same relative frame as c, in
   rule order. Shared by the build and the dive's cut (cutCopies), so the two
   can't expand a copy differently. */
export function expandCopy(V, c, made = d => d){
  const [si, t, cx, cy, cz, n] = c, out = [];
  for (const r of V.syms[si].rules){
    const lc = childCentre(V, r, n), w = applyG(lc, t), s = 2 ** (n - r.k), H = 2 ** n;
    // World corner = parent corner + (H + w − s)/2: the doubled centre back to a corner.
    out.push(made([r.sym, MUL[t * 48 + r.e], cx + (H + w[0] - s) / 2, cy + (H + w[1] - s) / 2, cz + (H + w[2] - s) / 2, n - r.k]));
  }
  return out;
}

/* ---- the build ---------------------------------------------------------------
   A copy is [sym, turn, cx, cy, cz, n]: its box is [c, c + 2^n) on each axis,
   relative to the node it's listed under. buildGrammar(store, g, D, start)
   returns { root, D, situations, perLevel, maxCopies }: `situations` is the
   memo's size, the bound hash-consing should meet or beat, perLevel[n] how
   many of them sit at level n, and maxCopies[n] the longest list among them
   (how much the copies overlap, plan H2). `start` is the root's situation, the axiom filling
   the box by default; step 4's re-root will pass another.

   Two shortcuts, both exact: a node no copy crosses is EMPTY, and a node
   inside a stopped cube body is solid(n), which is what interning its
   voxels would give. A list is sorted before it is keyed. Repeats aren't
   dropped: no grammar here makes the same copy twice (dropping them changed
   no id and no count, docs/grammar-log.md), and a repeat costs a memo
   entry, never a voxel. */
export function buildGrammar(store, g, D, start){
  const V = g.syms ? g : validate(g);
  const memo = new Map(), perLevel = new Array(D + 1).fill(0), maxCopies = new Array(D + 1).fill(0);
  const bufs = Array.from({ length: D + 1 }, () => new Uint32Array(8));
  const stopped = c => c[5] < V.E[c[0]];
  // A stopped pattern body must be at its body's size: checked where a copy is made.
  const made = c => {
    const s = V.syms[c[0]];
    if (stopped(c) && !s.cube && c[5] !== s.m) throw new Error(`grammar ${V.name}: a copy of ${s.name} stops at 2^${c[5]}, its body is 2^${s.m}`);
    return c;
  };
  const expand = c => expandCopy(V, c, made);
  const crosses = (c, x, y, z, side) => {
    const s = 2 ** c[5];
    return c[2] < x + side && c[2] + s > x && c[3] < y + side && c[3] + s > y && c[4] < z + side && c[4] + s > z;
  };
  const cmp = (a, b) => { for (let i = 0; i < 6; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
  const norm = list => list.sort(cmp);
  const S = V.syms;
  function rec(n, copies){
    if (!copies.length) return EMPTY;
    const side = 2 ** n;
    for (const c of copies)
      if (stopped(c) && S[c[0]].cube && c[2] <= 0 && c[3] <= 0 && c[4] <= 0 && c[2] + 2 ** c[5] >= side && c[3] + 2 ** c[5] >= side && c[4] + 2 ** c[5] >= side)
        return n ? store.solid(n) : FULL;
    const key = n + '|' + copies.join(';');
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    let id;
    if (n === 0){
      // A voxel: only stopped pattern bodies can be left (a cube one took the shortcut).
      id = EMPTY;
      for (const c of copies){
        const m = S[c[0]].m, M = 2 ** m;
        const d = applyG([1 - 2 * c[2] - M, 1 - 2 * c[3] - M, 1 - 2 * c[4] - M], INV[c[1]]);
        const v = d.map(q => (q + M - 1) / 2);
        if (bodyBit(S[c[0]], v[0] + M * (v[1] + M * v[2]))){ id = FULL; break; }
      }
    } else {
      const h = side / 2, big = [];
      for (const c of copies) if (!stopped(c) && c[5] > n - 1) big.push(...expand(c)); else big.push(c);
      const ch = bufs[n];
      for (let o = 0; o < 8; o++){
        const x = (o & 1) * h, y = (o >> 1 & 1) * h, z = (o >> 2) * h, sub = [];
        for (const c of big) if (crosses(c, x, y, z, h)) sub.push([c[0], c[1], c[2] - x, c[3] - y, c[4] - z, c[5]]);
        ch[o] = rec(n - 1, norm(sub));
      }
      id = store.intern(n, ch);
    }
    memo.set(key, id);
    perLevel[n]++;
    if (copies.length > maxCopies[n]) maxCopies[n] = copies.length;
    return id;
  }
  const first = start || [[V.axiom, 0, 0, 0, 0, D]];
  for (const c of first) made(c);
  const root = rec(D, norm(first.map(c => c.slice())));
  return { root, D, situations: memo.size, perLevel, maxCopies };
}

/* ---- the catalogue ---------------------------------------------------------
   The three you chose first (plan §7 Q2): one with overlap, one held to a
   testbed row, one with turns. Each with what it is held to. */
const OCT6 = [[2, 1, 1], [0, 1, 1], [1, 2, 1], [1, 0, 1], [1, 1, 2], [1, 1, 0]];

/* The octahedron sampled at 4³: a voxel whose doubled centre d (each of
   ±1, ±3) has |dx| + |dy| + |dz| ≤ 4, i.e. |x| + |y| + |z| ≤ 1 in the box's
   [−1, 1]³. The sums are 3, 5, 7 or 9, so no centre is on the face, and
   only the inner 2³ is in: the fractal study's octahedra end on these
   eight voxels (fractal-shapes.mjs, `octahedral`, stopping at 4 across). */
function octaBody(){
  const bits = [0, 0];
  for (let z = 0; z < 4; z++) for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++)
    if (Math.abs(2 * x - 3) + Math.abs(2 * y - 3) + Math.abs(2 * z - 3) <= 4){
      const i = x + 4 * (y + 4 * z);
      bits[i >> 5] = (bits[i >> 5] | (1 << (i & 31))) >>> 0;
    }
  return bits;
}

/* The twisting lattice. Cube bodies can't show a turn (a turned cube is the
   cube), so the turns have to show through the rules: the copies sit on a
   chiral path of three cube edges from corner (0, 0, 0) to (3, 3, 3) of the
   4³ grid, along x, then y, then z, ten cells, and each copy is turned a
   quarter about the axis of its edge. The path alone (`twist0`, the
   control) is kept by one half turn of Oh, the one that runs it backwards,
   (x, y, z) → (3 − z, 3 − y, 3 − x); the turned copies break even that
   (test/grammar-core.test.js works the argument with MUL). */
const PATH = [];
for (let t = 0; t < 4; t++) PATH.push([[t, 0, 0], RX]);
for (let t = 1; t < 4; t++) PATH.push([[3, t, 0], RY]);
for (let t = 1; t < 4; t++) PATH.push([[3, 3, t], RZ]);

/* Struts (the twist sketch, experiments/grammar-twists.mjs; findings §8). A
   strut [ax, a, b] is four quarter cells of the 4³ grid: coordinate ax runs
   0 … 3, coordinate ax + 1 is a and ax + 2 is b (cyclically). The cube
   frame's twelve are its edges, (a, b) ∈ {0, 3}². strutRules(family,
   struts, turned) gives a rule a cell: a cell on one strut of the whole
   family is turned a quarter about that strut's axis (if `turned`), and a
   joint, where the family's struts cross (the frame's corners), keeps its
   parent's turn. So one level holds turned and unturned copies, both
   parities, and reaches all 24 rotations (the thread, whose every copy is
   turned, reaches 12 a level: findings §4). */
export const strutCells = ([ax, a, b]) => [0, 1, 2, 3].map(t => { const c = [0, 0, 0]; c[ax] = t; c[(ax + 1) % 3] = a; c[(ax + 2) % 3] = b; return c; });
const twelve = ab => [0, 1, 2].flatMap(ax => ab.flatMap(a => ab.map(b => [ax, a, b])));
export const FRAME = twelve([0, 3]), GYM = twelve([1, 2]);
export function strutRules(family, struts, turned){
  const onFull = new Map(), AX = [RX, RY, RZ], rules = new Map();
  for (const s of family) for (const c of strutCells(s)) onFull.set(c.join(), (onFull.get(c.join()) || 0) + 1);
  for (const s of struts) for (const c of strutCells(s))
    rules.set(c.join(), { sym: 'A', e: turned && onFull.get(c.join()) === 1 ? AX[s[0]] : 0, off: c, k: 2 });
  return [...rules.values()];
}
/* frame10, the twisting frame (findings Q5): the frame less its y and z edges
   at the corner (3, 3, 3), the fullest frame no rotation keeps. Its one
   symmetry is the mirror swapping y and z, which no turn is. */
const FRAME10 = FRAME.filter(([ax, a, b]) => !(ax > 0 && a === 3 && b === 3));

export const GRAMMARS = [
  {
    name: 'flake', axiom: 'A', grid: 2, sym: 48,
    note: 'the octahedron flake: six half-size copies at ±½ on each axis, overlapping, ending on the octahedron at 4³',
    cross: "fractal-shapes.mjs's octahedral(D − 2), same root id",
    symbols: { A: { body: { m: 2, bits: octaBody() }, outline: -1, rules: OCT6.map(off => ({ sym: 'A', e: 0, off, k: 1 })) } },
  },
  {
    /* The flake's dive body (findings Q3): the same six copies, stopping on
       2³ cubes. The octahedron's 2³ core isn't its own coarse image (one
       level more puts six cores where it was, and under *any* they fill the
       4³ cross, 32 cells), so a re-root would pop. The cube of 2³ is: its
       expansion's six 2³ cubes at half-cell offsets touch all eight octants
       of the 4³. The fixed point found by iterating from the full 4³ is that
       same cross, and the world it makes is this one (test/grammar-core.test.js). */
    name: 'flakecube', axiom: 'A', grid: 2, sym: 48, dive: true,
    note: 'the octahedron flake with cube bodies of 2³: its own coarse image under any, so it dives',
    cross: 'the any-fixed-point check, and the dive against the oracle',
    symbols: { A: { body: { m: 1, bits: [255, 0] }, outline: 1, rules: OCT6.map(off => ({ sym: 'A', e: 0, off, k: 1 })) } },
  },
  {
    name: 'sponge56', axiom: 'A', grid: 2, sym: 48, dive: true,
    note: 'the 56/64 sponge: the 4³ grid less its inner 2³, quarter-size copies, cube body',
    cross: "the shells row ·FEV (uniform) through fromRadix4 at L = D/2, same root id",
    symbols: { A: { rules: Array.from({ length: 64 }, (_, i) => [i & 3, i >> 2 & 3, i >> 4])
      .filter(p => !p.every(v => v === 1 || v === 2)).map(off => ({ sym: 'A', e: 0, off, k: 2 })) } },
  },
  {
    name: 'frame', axiom: 'A', grid: 2, sym: 48, dive: true,
    note: 'the cube frame: the 32 edge and corner cells of the 4³ grid, quarter-size copies, cube body, open on every face',
    cross: "the shells row ··EV (uniform) through fromRadix4 at L = D/2, same root id",
    symbols: { A: { rules: FRAME.flatMap(strutCells).filter((c, i, all) => all.findIndex(d => d.join() === c.join()) === i)
      .map(off => ({ sym: 'A', e: 0, off, k: 2 })) } },
  },
  {
    name: 'frame10', axiom: 'A', grid: 2, sym: 1, dive: true,
    note: 'the twisting frame: the cube frame less two edges at one corner, each edge cell turned a quarter about its edge, the corners not',
    cross: 'root stabilizer, and the sketch\'s candidate (experiments/grammar-twists.mjs)',
    symbols: { A: { rules: strutRules(FRAME, FRAME10, true) } },
  },
  {
    name: 'twist', axiom: 'A', grid: 2, sym: 1, dive: true,
    note: 'the twisting lattice: ten quarter-size copies on a chiral path of three edges, each turned a quarter about its edge, cube body',
    cross: 'root stabilizer, and DAG ÷ Oh classes against twist0',
    symbols: { A: { rules: PATH.map(([off, e]) => ({ sym: 'A', e, off, k: 2 })) } },
  },
  {
    name: 'twist0', axiom: 'A', grid: 2, sym: 2, control: true,
    note: 'the control: the twisting lattice without its turns',
    cross: 'root stabilizer',
    symbols: { A: { rules: PATH.map(([off]) => ({ sym: 'A', e: 0, off, k: 2 })) } },
  },
];
export const grammarByName = name => {
  const g = GRAMMARS.find(s => s.name === name);
  if (!g) throw new Error(`no grammar "${name}"`);
  return g;
};

/* ---- the world (cyclicworld.md step 2) ---------------------------------------
   `grammar:<name>` in the stream viewer, built on its thread by buildGrammar
   (milliseconds: 1,472 nodes for frame10 at D = 20, the most). The menu's
   grammars, in order: the twist0 control stays step 1's measurement. */
export const GRAMMAR_WORLDS = [
  { name: 'flake', label: 'octahedron flake (six half-size copies, overlapping)' },
  { name: 'flakecube', label: 'octahedron flake on cubes (its own coarse image under any)' },
  { name: 'frame', label: 'cube frame of cube frames' },
  { name: 'frame10', label: 'twisting frame (less two edges, turned copies)' },
  { name: 'sponge56', label: '56/64 sponge (sealed: a cube from outside)' },
  { name: 'twist', label: 'twisting thread (ten turned copies on a path)' },
];
/* `deep` (your answer to findings Q16 (b), 2026-12-08): past `max` the menu goes
   on in even steps to 38, where the deep-D measurement flew frame10 and flakecube
   at D = 20's frame times (findings §12). 39 is where chunk-core's nodeAt breaks
   (a shift count past 31). Past 20 the even D only, the flake's too: they're for
   flying through, and a link still opens the flake at an odd one. */
export const GRAMMAR_D = { min: 8, max: 20, open: 12, deep: 38 };
/* The depths a grammar is offered at (your answer to findings Q1): only those
   where every level is a whole level of the grammar, so a depth always means
   one more. That's a multiple of the gcd of its sizes k: every D for the
   flake (k = 1), even D for the quarter-size ones (k = 2), whose odd D would
   end on 2³ cubes, the world at D − 1 with every voxel doubled. */
export function grammarStep(g){
  const V = g.syms ? g : validate(g), gcd = (a, b) => b ? gcd(b, a % b) : a;
  return V.syms.reduce((a, s) => s.rules.reduce((b, r) => gcd(b, r.k), a), 0);
}
export const grammarDepths = g => {
  const step = grammarStep(g), out = [];
  for (let D = GRAMMAR_D.min; D <= GRAMMAR_D.max; D++) if (D % step === 0) out.push(D);
  for (let D = GRAMMAR_D.max + 2; D <= GRAMMAR_D.deep; D += 2) if (D % step === 0) out.push(D);
  return out;
};

/* The colour (colours.js, kind 'grammar'): a descriptor { kind, name, D, c }
   that a file carries, so it's outside input, checked here. The field is
   the kit's gamut (kit-core, GAMUT_LIFT and GAMUT_SPAN) in the frame of the
   copy of side 2^c that holds the point, turned with it: a turned copy shows
   a turned gradient, so the twist reads in the colour as well as the voxels.
   c = D − 2 by default, the root's 4³ cells (grammar-log §9: at c = 6, copies
   64 voxels across, a D = 12 world from outside was a rainbow speckle, and
   at D − 4 still busy; at D − 2 each strut of the twisting frame is one
   gradient, turned). It's relative to the root, so step 4's re-root, which
   changes the root, will have to choose again.

   Which copy holds the point: the first whose box holds it, in rule order,
   by the oracle's centres. Only the flake's boxes overlap, and there a
   voxel one copy drew can take its neighbour's frame, a seam where they
   overlap. The plan wanted "the copy that drew the voxel", the oracle's
   own rule (the first copy that holds it solid), and it was 12 µs a solid
   voxel of the flake: choosing among overlapping copies runs the oracle to
   the voxels at every level. The first box is 0.3–0.5 µs for every
   grammar. A point in a hole of its copy takes that copy's frame. It reads
   position alone, not the sample's level: a coarse cell's mean is its
   samples' (chunk-core's meanUnder), each placed by its own centre. */
export const GRAMMAR_COLOUR_UP = 2;
const GAMUT_LIFT = 40, GAMUT_SPAN = 215;
/* A dived world's colour (step 4) also carries `frames`: the copies its
   colour starts from, in the order the colour picks among them, each
   [sym, turn, x, y, z, n] relative to the root, as reroot leaves them. The
   default is the axiom filling the root, which is the step 2 field. With
   frames, c may be above D: the colour copy is bigger than the root. A file
   carries them, so they're checked like the rest: whole numbers, a symbol
   and a turn that exist, a box that crosses the root, at most DIVE_FRAMES. */
export const DIVE_FRAMES = 4096, DIVE_LEVELS = 1000;
/* `look` (findings Q18 (b), 2026-12-08): 'fixed', the default, is the
   gradient above; 'levels' is the colour at every level (LEVELS, below).
   The default is left out of the descriptor, so a world in today's colour
   writes the bytes it always did. A dived world's frames take the default
   only: the two were never measured together. */
export const GRAMMAR_LOOKS = ['fixed', 'levels'];
export function grammarDesc({ name, D, c = Math.max(0, D - GRAMMAR_COLOUR_UP), frames, look = 'fixed' } = {}){
  const g = grammarByName(name);
  // 30 until the deep-D measurement (docs/dive-alternatives.md): the field does no
  // 32-bit arithmetic, so the bound is GRAMMAR_D.deep's, with room.
  if (!isInt(D) || D < 1 || D > 40) throw new Error(`grammar colour: D ${D} isn't 1 to 40`);
  if (!GRAMMAR_LOOKS.includes(look)) throw new Error(`grammar colour: look ${typeof look === 'string' ? look.slice(0, 40) : typeof look} isn't one of ${GRAMMAR_LOOKS.join(', ')}`);
  if (look !== 'fixed' && frames !== undefined) throw new Error(`grammar colour: the ${look} look takes no frames`);
  if (frames === undefined){
    if (!isInt(c) || c < 0 || c > D) throw new Error(`grammar colour: level ${c} isn't 0 to ${D}`);
    return look === 'fixed' ? { kind: 'grammar', name, D, c } : { kind: 'grammar', name, D, c, look };
  }
  const V = validate(g), R = 2 ** D;
  if (!Array.isArray(frames) || !frames.length || frames.length > DIVE_FRAMES) throw new Error(`grammar colour: frames aren't a list of 1 to ${DIVE_FRAMES}`);
  let top = D;
  const out = frames.map((f, i) => {
    if (!Array.isArray(f) || f.length !== 6 || !f.every(isInt)) throw new Error(`grammar colour: frame ${i} isn't six whole numbers`);
    const [si, t, x, y, z, n] = f;
    if (si < 0 || si >= V.syms.length) throw new Error(`grammar colour: frame ${i} names no symbol`);
    if (t < 0 || t > 47) throw new Error(`grammar colour: frame ${i}'s turn isn't an Oh element`);
    if (n < 0 || n > DIVE_LEVELS) throw new Error(`grammar colour: frame ${i}'s size 2^${n} isn't 2^0 to 2^${DIVE_LEVELS}`);
    const s = 2 ** n;
    if (!(x < R && x + s > 0 && y < R && y + s > 0 && z < R && z + s > 0)) throw new Error(`grammar colour: frame ${i} doesn't cross the root`);
    top = Math.max(top, n);
    return f.slice();
  });
  if (!isInt(c) || c < 0 || c > top) throw new Error(`grammar colour: level ${c} isn't 0 to ${top}`);
  return { kind: 'grammar', name, D, c, frames: out };
}
export function grammarColour(desc, rgb8){
  const d = grammarDesc(desc), D = d.D, C = d.c;
  const { V, centres, axiom } = oracleParts(grammarByName(d.name), D);
  const frames = d.frames || [[axiom, 0, 0, 0, 0, D]];
  /* Which rules cover each cell of a parent's grid (2^grid a side): a rule's
     box is whole grid cells, the same at every size, so a point finds its
     candidates by its cell instead of testing every box (the sponge's 56
     were 7 µs a sample, random points; one lookup is ~0.3). */
  const G = 2 ** V.grid, table = V.syms.map(sy => {
    const t = Array.from({ length: G ** 3 }, () => []);
    sy.rules.forEach((r, i) => {
      const span = 2 ** (V.grid - r.k);
      for (let z = 0; z < span; z++) for (let y = 0; y < span; y++) for (let x = 0; x < span; x++)
        t[r.off[0] + x + G * (r.off[1] + y + G * (r.off[2] + z))].push(i);
    });
    return t;
  });
  if (d.look === 'levels') return levelsField(V, centres, axiom, D, table, rgb8);
  const q = [0, 0, 0], u = [0, 0, 0], cell = v => Math.min(G - 1, Math.max(0, Math.floor(v)));
  return (x, y, z) => {
    /* The first frame whose box holds the point. A point in none of them (empty
       space between frames: a sample is a solid node's centre, and every solid
       voxel is in a frame, so only a node straddling a frame's edge can land
       here) takes the first frame's. */
    let f = frames[0];
    for (const fr of frames){
      const s = 2 ** fr[5];
      if (x >= fr[2] && x < fr[2] + s && y >= fr[3] && y < fr[3] + s && z >= fr[4] && z < fr[4] + s){ f = fr; break; }
    }
    let si = f[0], n = f[5];
    const H = 2 ** n;
    q[0] = 2 * (x - f[2]) - H; q[1] = 2 * (y - f[3]) - H; q[2] = 2 * (z - f[4]) - H;
    if (f[1]){ const w = applyG(q, INV[f[1]]); q[0] = w[0]; q[1] = w[1]; q[2] = w[2]; }
    while (n > C && n >= V.E[si]){
      // The point's grid cell in this copy: q is doubled, the copy's half side 2^n.
      const k = G / 2 ** (n + 1), hits = table[si][cell((q[0] + 2 ** n) * k) + G * (cell((q[1] + 2 ** n) * k) + G * cell((q[2] + 2 ** n) * k))];
      if (!hits.length) break;
      const r = V.syms[si].rules[hits[0]], cc = centres[si][hits[0]][n];
      u[0] = q[0] - cc[0]; u[1] = q[1] - cc[1]; u[2] = q[2] - cc[2];
      const w = applyG(u, INV[r.e]);
      si = r.sym; n -= r.k; q[0] = w[0]; q[1] = w[1]; q[2] = w[2];
    }
    // The point's place in its copy, 0 to 1 an axis; a symbol after the first turns the channels.
    const h = 2 ** n, g = a => GAMUT_LIFT + GAMUT_SPAN * Math.min(1, Math.max(0, (q[(a + si) % 3] + h) / (2 * h)));
    return rgb8(g(0), g(1), g(2));
  };
}


/* ---- the colour at every level (look 'levels'; findings §13, Q18 (b)) --------
   Each copy the point is in, from the root down, adds a term: the point's
   place in that copy on each axis, −½ to ½, turned with the copy (and the
   channels turned by the symbol, as above). Each channel is the kit's gamut
   of its sum through a triangle wave, so it wraps without a jump and never
   sticks at an end. Every level has the same amplitude A, so whatever scale
   you look at, the copies at that scale make A's worth of colour: the
   gradient above is flat from 16 levels in (findings §12), this isn't.

   It reads the sample's level (the fourth argument every field gets). A
   copy's term fades in as it grows: nothing at 2^FROM cells of the sample's
   level across, all of it at 2^FULL. Without the fade a copy just resolved
   brought its whole term at once, and coarse cells were a rainbow speckle
   (the sketch's first try, as grammar-log §9's c = 6). With it, a lod change
   still moves a cell's colour by about a third of the colour in view (the
   pop, findings §13.1): the price, judged by flying it. The ramp was 2^2 to
   2^10 when it was built, and the far view speckled, cells smaller than a
   pixel each a different colour (findings §13.3). Since Q21 (b) it's 2^4 to
   2^12, the same colour 4× coarser: the finest copies that colour a cell
   are 16 of its cells across, not 4, and the grain between neighbouring
   cells is about 40% of what it was. Moving only FROM shortened the ramp,
   so each level arrived faster, and the pop rose by a quarter (§13.5).

   Which copies: the first chain in rule order whose copies could all hold
   the point, depth first. Where boxes don't overlap that's the first box at
   each level, as the gradient takes. Where they do (the flakes), the first
   box is often a copy the point isn't in, and a descent by first boxes died
   a few levels on: flakecube at D = 38 was one colour inside the flake. A
   box alone was the first build's test, and it cost flakecube most of a
   minute a stop in the page (findings §13.3): a point in a copy's box but
   outside its octahedron only showed as a dead end many levels down. So a
   symbol with an `outline` (validate(), the flakes) is also skipped when no
   voxel of the sample's cell lies within it, 2^n + b. Doubled, the cell's
   voxel centres are odd and within 2^level − 1 of its centre on each axis,
   so the nearest to the copy's centre is max(1, |q| − (2^level − 1)) an
   axis: 1 where the cell straddles the copy's mid-plane. Then the copy the
   chain picks could have drawn the cell. A point no chain reaches (a node straddling a
   copy's edge) takes the first boxes as far as they go. Measured in the
   sketch, 3 µs a sample on frame10 and 10.6 on flakecube at D = 38,
   against 0.3 and 0.5 for the gradient. The outline didn't make it faster
   (findings §13.5): it trims a tenth of flakecube's wrong turns, but each
   copy tried costs more, and most of the time is depth, 33 copies a sample
   against frame10's 17. A world in the default look never runs this. */
export const LEVELS = { A: 0.5, FROM: 4, FULL: 12, LIFT: 40, SPAN: 215, PHASE: [0.25, 0.38, 0.51] };
// Each Oh element as where it takes each axis and its sign: applyG without the array.
const AXIS = Array.from({ length: 48 }, (_, e) => applyG([1, 2, 3], e));
function levelsField(V, centres, axiom, D, table, rgb8){
  const GR = 2 ** V.grid, { A, FROM, FULL, LIFT, SPAN, PHASE } = LEVELS;
  const Q = new Float64Array(3 * (D + 1)), PATH_S = new Int32Array(D + 2), PATH_N = new Int32Array(D + 2);
  const cell = v => Math.min(GR - 1, Math.max(0, Math.floor(v)));
  const OUT = V.syms.map(s => s.outline);
  let stop = 0, top = 0, reach = 0;
  const hitsAt = (si, n) => {
    const o = 3 * n, h = 2 ** n, k = GR / 2 ** (n + 1);
    return table[si][cell((Q[o] + h) * k) + GR * (cell((Q[o + 1] + h) * k) + GR * cell((Q[o + 2] + h) * k))];
  };
  // Into rule i's copy: its q at slot n − k, from slot n.
  const into = (si, i, n) => {
    const r = V.syms[si].rules[i], cc = centres[si][i][n], m = n - r.k, g = AXIS[INV[r.e]], o = 3 * n, p = 3 * m;
    const u0 = Q[o] - cc[0], u1 = Q[o + 1] - cc[1], u2 = Q[o + 2] - cc[2];
    for (let a = 0; a < 3; a++){ const w = g[a], j = (w < 0 ? -w : w) - 1, v = j === 0 ? u0 : j === 1 ? u1 : u2; Q[p + a] = w < 0 ? -v : v; }
    return m;
  };
  const chain = (si, n) => {
    if (OUT[si] !== null){
      const o = 3 * n;
      if (Math.max(1, Math.abs(Q[o]) - reach) + Math.max(1, Math.abs(Q[o + 1]) - reach) + Math.max(1, Math.abs(Q[o + 2]) - reach) > 2 ** n + OUT[si]) return false;
    }
    PATH_S[top] = si; PATH_N[top] = n; top++;
    if (n < V.E[si] || n - 1 < stop) return true;
    for (const i of hitsAt(si, n)){
      const r = V.syms[si].rules[i], m = into(si, i, n);
      if (m < stop || chain(r.sym, m)) return true;
    }
    top--;
    return false;
  };
  const greedy = (si, n) => {
    top = 0;
    while (n >= stop){
      PATH_S[top] = si; PATH_N[top] = n; top++;
      if (n < V.E[si]) return;
      const hits = hitsAt(si, n);
      if (!hits.length) return;
      const r = V.syms[si].rules[hits[0]];
      n = into(si, hits[0], n); si = r.sym;
    }
  };
  const tri = x => { const f = x - Math.floor(x); return 1 - Math.abs(2 * f - 1); };
  return (x, y, z, level = 0) => {
    const H = 2 ** D;
    Q[3 * D] = 2 * x - H; Q[3 * D + 1] = 2 * y - H; Q[3 * D + 2] = 2 * z - H;
    stop = level + FROM; top = 0; reach = 2 ** level - 1;
    if (D >= stop && !chain(axiom, D)) greedy(axiom, D);
    let a0 = 0, a1 = 0, a2 = 0;
    // Root down, so the sum is the same whichever way the chain was found.
    for (let t = 0; t < top; t++){
      const si = PATH_S[t], n = PATH_N[t], o = 3 * n, h = 2 ** n, f = Math.min(1, (n - stop) / (FULL - FROM));
      a0 += f * Q[o + si % 3] / (2 * h); a1 += f * Q[o + (1 + si) % 3] / (2 * h); a2 += f * Q[o + (2 + si) % 3] / (2 * h);
    }
    return rgb8(LIFT + SPAN * tri(PHASE[0] + A * a0), LIFT + SPAN * tri(PHASE[1] + A * a1), LIFT + SPAN * tri(PHASE[2] + A * a2));
  };
}

/* ---- the dive (cyclicworld.md step 4) ----------------------------------------
   A re-root. The eye has come close enough that the world's voxels are the
   limit of what it can see. Take a box of side 2^(D − p) around the eye,
   list the copies that cross it (its situation), and build a new world from
   that list at the same D: p more levels of the grammar inside the box, and
   the eye scaled about the box's corner by 2^p. Corners are whole voxels and
   the scale a power of two, so the move is exact, and the world after any
   number of re-roots is still a list of a few copies with integer corners:
   the dive never reaches the D ≈ 22 point where a float eye shows.

   p is the grammar's step (grammarStep: 1 for the flake, 2 for the
   quarter-size ones), so each re-root adds whole levels of the grammar. A
   re-root by 1 on a quarter-size grammar would end on 2³ cubes, the odd-D
   world, and show nothing new.

   Why it can be invisible (H9): under *any* a coarse cell is drawn when its
   node holds a voxel, so the world at D is the *any* image of the world at
   D + p exactly when every body is the coarse image of its own expansion.
   For a cube body one voxel across that's true of every grammar (an
   expansion is never empty); for the flake's octahedra it isn't, so the
   flake doesn't dive, and flakecube does (`dive: true` in the catalogue,
   checked by the test from the voxels). Then the new world's chunk at lod
   l + p is the old world's at lod l, over the same space, and only the lods
   below p are new.

   The box is aligned to half its side, so the eye can always be within a
   quarter side of its centre, and so every chunk and every 8³ brick at the
   lods compared sits on the same grid in both worlds (a per-brick rule
   decides per brick, and a brick that straddled two would decide
   differently). */

/* The copies of `list` that cross the box [lo, lo + side)³, expanding any
   copy bigger than 2^level (and not stopped) until none is, in order: a
   copy's children replace it in rule order.

   `keep`, for the colour's frames: an expanded copy stays too, after its
   children. The colour descends greedily: at each level it takes the first
   copy whose box holds the point, and stops in it if none of that copy's
   children holds the point. Where copies overlap (the flake), a later
   sibling's child can hold a point its first copy's children don't, and
   without the copy kept the point would land there (the test found it, two
   re-roots into flakecube). Kept after its children, the copy catches just
   those points. A copy already in the list (a re-cut expands a kept copy
   again) isn't listed twice, so the first place it was put is its place. */
export function cutCopies(V, list, level, lo, side, keep = false){
  const out = [], seen = keep ? new Set() : null;
  const put = c => { if (keep){ const k = c.join(); if (seen.has(k)) return; seen.add(k); } out.push(c); };
  const visit = c => {
    const s = 2 ** c[5];
    if (!(c[2] < lo[0] + side && c[2] + s > lo[0] && c[3] < lo[1] + side && c[3] + s > lo[1] && c[4] < lo[2] + side && c[4] + s > lo[2])) return;
    if (c[5] > level && c[5] >= V.E[c[0]]){ for (const d of expandCopy(V, c)) visit(d); if (keep) put(c); return; }
    put(c);
  };
  for (const c of list) visit(c);
  return out;
}

/* A dive's state: the world's start (the build's situation for the root),
   the colour's frames and level, and how many re-roots made it. At the top
   it's the axiom, and the step 2 colour. */
export function diveTop(g, D){
  const V = g.syms ? g : validate(g), a = [V.axiom, 0, 0, 0, 0, D];
  return { start: [a], frames: [a.slice()], c: Math.max(0, D - GRAMMAR_COLOUR_UP), depth: 0 };
}

/* The box for an eye: corners on a grid of half the box's side, the one
   whose centre is nearest the eye on each axis, kept inside the root.
   Integer arithmetic on the grid index. */
export function diveCorner(D, p, eye){
  const side = 2 ** (D - p), h = side / 2, top = 2 ** D - side;
  return eye.map(v => Math.min(top, Math.max(0, Math.round((v - h) / h) * h)));
}

/* One re-root: the state of the world inside the box at `corner`, with p more
   levels. `colour` is how the colour follows (findings Q6, measured both
   ways in findings §11):
     'fixed'  the colour copy stays the same size in the grammar, so it grows
              by 2^p in the new world's voxels: frames cut at the colour
              level (or the box's, if that's bigger), c + p. Exact, so a
              re-root changes no colour, and the dive fades to one gradient:
              after a re-root or two the colour copy is bigger than the root.
     'root'   the colour level stays D − 2 of each new root, as step 2's
              world does. The colour copies are 2^p smaller in the grammar
              after every re-root, so every re-root changes the colours. */
export function reroot(g, dive, D, corner, p, colour = 'fixed'){
  const V = g.syms ? g : validate(g), side = 2 ** (D - p);
  if (!isInt(p) || p < 1 || p > D - 1) throw new Error(`reroot: p = ${p} isn't 1 to D − 1`);
  if (!Array.isArray(corner) || corner.length !== 3 || !corner.every(v => isInt(v) && v >= 0 && v <= 2 ** D - side && v % (side / 2) === 0))
    throw new Error(`reroot: the corner ${corner} isn't on the grid of half boxes inside the root`);
  const k = 2 ** p, scale = c => [c[0], c[1], (c[2] - corner[0]) * k, (c[3] - corner[1]) * k, (c[4] - corner[2]) * k, c[5] + p];
  const start = cutCopies(V, dive.start, D - p, corner, side).map(scale);
  if (!start.length) throw new Error('reroot: the box holds nothing');
  let frames, c;
  if (colour === 'fixed'){
    frames = cutCopies(V, dive.frames, Math.max(dive.c, D - p), corner, side, true).map(scale);
    c = dive.c + p;
  } else if (colour === 'root'){
    frames = cutCopies(V, dive.frames, D - p, corner, side, true).map(scale);
    c = Math.max(0, D - GRAMMAR_COLOUR_UP);
  } else throw new Error(`reroot: no colour rule "${colour}"`);
  return { start, frames, c, depth: dive.depth + 1 };
}

/* When to re-root (the page hands it the eye and its clearance, in voxels).
   In: the eye is inside the root and closer than DIVE_IN to a solid voxel,
   so the voxels near it are big. Out, while there's a dive to unwind: the
   eye has left the root, or the clearance is past DIVE_IN · 2^(p+1), twice
   what a re-root in leaves it, so in and out don't chase each other. */
export const DIVE_IN = 16;
export function diveDecision({ D, p, depth, clear, eye }){
  const R = 2 ** D, inside = eye.every(v => v >= 0 && v < R);
  if (depth > 0 && (!inside || clear > DIVE_IN * 2 ** (p + 1))) return 'out';
  if (inside && clear >= 0 && clear < DIVE_IN) return 'in';
  return null;
}
