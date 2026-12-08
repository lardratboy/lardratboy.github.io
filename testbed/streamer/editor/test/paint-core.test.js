/* paint-core.js against oracles of its own (editor/README.md, "Tests"):
     - the cell: rgb in and out, hex in and out, on random colours;
     - the plane: the (u, v) table written out by hand, cellOf and uvOf
       inverse, and rayPlane by aiming: a ray from a random eye through a
       random point of a random cell's middle must come back as that cell;
       rays parallel, behind and outside come back null;
     - the ray: raycast against a brute force over every solid cell's box
       (the least entry t, the face it enters by), on random grids, from
       inside and out, with and without the cut-away;
     - the footprints: the stamp's counts (1, 4, 5, 12, 21 round; s² square)
       and its symmetry; Bresenham's cells 8-connected, end to end, within
       half a cell of the true line; the box shapes against Manhattan
       distance to the outside (an outline of thickness t is every shape
       cell within t of a cell outside it); the flood against repeated
       relaxation; the mirror by images;
     - strokes and undo: random strokes undone to the start and redone to
       the end, the count and the dirty box kept, a stroke that ends where
       it started making no entry, the history's cell limit;
     - the bricks: each level's count and occ (4³ and 16³) against counts
       of their own after strokes, undo and redo; the ray on sparse grids
       (most bricks empty) and through brick corners against the brute
       force and the plain march; one step a 16³ brick across an empty cube,
       and under a step every two cells on scattered dots;
     - the slice operations and planeOfFace, cell by cell;
     - the custom brush: flips, the quarter turn, double and halve, the
       handles, RGBA out and in, the three modes as stamps, row 0 the top
       of the slice panel, and a brush picked up on one plane and stamped
       on another (any axes) picked up again the same; values in
       footprints and applyCells (paint writes air, recolour never);
   then mutants of paint-core.js's text, written beside it and removed
   after, each of which the same checks must catch. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as REAL from '../paint-core.js';
import { to6 as ENGINE_TO6 } from '../../attr-core.js';
import { sixBitWords } from '../../vdag-core.js';

const HERE = dirname(fileURLToPath(import.meta.url)), SRC = join(HERE, '..', 'paint-core.js');

// A seeded generator (mulberry32), so a failure can be run again.
function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, n) => Math.floor(r() * n);
// The first difference of two lists, or null (never assert.deepEqual on long lists: CLAUDE.md).
const firstDiff = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (String(a[i]) !== String(b[i])) return `at ${i}: ${a[i]} vs ${b[i]}`; return null; };
const keyOf = c => c.join(',');
const sorted = cells => cells.map(keyOf).sort();

function randomGrid(P, N, r, fill = 0.08){
  const g = P.createGrid(N);
  // Blobs, so rays meet faces from every side.
  for (let b = 0; b < 6; b++){
    const c = [int(r, N), int(r, N), int(r, N)], R = 1 + r() * N / 5, col = P.cellRgb(int(r, 256), int(r, 256), int(r, 256));
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
      if ((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2 < R * R) P.writeCell(g, P.indexOf(N, x, y, z), col);
  }
  for (let i = 0; i < N * N * N * fill / 8; i++) P.writeCell(g, int(r, N * N * N), P.cellRgb(int(r, 256), 1, 2));
  return g;
}

/* ---- the checks, each a function of the module (the real one, or a mutant) ---- */
const CHECKS = {
  cells(P){
    // RGB666: every 8-bit value snaps to what a six-bit file gives back (vdag-core's
    // sixBitWords) and to the engine's level (attr-core's to6), and a snapped value to itself.
    const engine = sixBitWords(Uint32Array.from({ length: 256 }, (_, v) => v));
    const levels = new Set();
    for (let v = 0; v < 256; v++){
      assert.equal(P.snap8(v), engine[v], `snap of ${v}`);
      assert.equal(P.to6(v), ENGINE_TO6(v), `level of ${v}`);
      assert.equal(P.snap8(P.snap8(v)), P.snap8(v), 'a snapped value snaps to itself');
      assert.equal(P.from6(P.to6(v)), P.snap8(v));
      levels.add(P.snap8(v));
    }
    assert.equal(levels.size, 64, 'sixty-four levels a channel');
    const r = rng(1);
    for (let i = 0; i < 500; i++){
      const rgb = [int(r, 256), int(r, 256), int(r, 256)], c = P.cellRgb(...rgb), snapped = rgb.map(v => engine[v]);
      assert.ok(c >>> 24 === 255, 'a solid cell has alpha 255');
      assert.deepEqual(P.rgbOf(c), snapped);
      assert.deepEqual(P.levelsOf(c), rgb.map(ENGINE_TO6));
      assert.equal(P.cellOfHex(P.hexOf(c)), c);
      // Little-endian bytes are R, G, B, A: what the 3D texture reads.
      const bytes = new Uint8Array(Uint32Array.of(c).buffer);
      assert.deepEqual(Array.from(bytes), [...snapped, 255]);
    }
  },
  plane(P){
    // The table, by hand: axis → [u axis, v axis].
    assert.deepEqual([0, 1, 2].map(a => [P.U_AXIS[a], P.V_AXIS[a]]), [[2, 1], [0, 2], [0, 1]]);
    const r = rng(2), N = 32;
    for (let i = 0; i < 300; i++){
      const plane = P.createPlane(int(r, 3), int(r, N)), u = int(r, N), v = int(r, N), p = P.cellOf(plane, u, v);
      assert.equal(p[plane.axis], plane.k);
      assert.deepEqual(P.uvOf(plane, p), [u, v]);
      // Aim: a ray from a random eye through a random point of the cell's middle.
      const target = [0, 1, 2].map(a => a === plane.axis ? plane.k + 0.5 : p[a] + 0.05 + 0.9 * r());
      const eye = [0, 1, 2].map(a => a === plane.axis ? target[a] + (r() < 0.5 ? -1 : 1) * (1 + r() * 60) : -20 + r() * 72);
      const d = target.map((t, a) => t - eye[a]), l = Math.hypot(...d);
      const h = P.rayPlane(plane, N, eye, d.map(x => x / l));
      assert.ok(h, `aimed at ${p} on ${JSON.stringify(plane)}`);
      assert.deepEqual([h.u, h.v], [u, v]);
      assert.ok(Math.abs(h.t - l) < 1e-6 * l + 1e-9);
      // Behind: the same ray turned round.
      assert.equal(P.rayPlane(plane, N, eye, d.map(x => -x / l)), null);
    }
    const plane = P.createPlane(1, 5);
    assert.equal(P.rayPlane(plane, N, [3, 9, 3], [1, 0, 0]), null, 'parallel');
    assert.equal(P.rayPlane(plane, N, [40, 9, 3], [0, -1, 0]), null, 'outside the slice');
    assert.equal(P.rayPlane(plane, N, [-0.5, 9, 3], [0, -1, 0]), null, 'just outside');
    assert.equal(P.rayPlane(plane, N, [N, 9, 3], [0, -1, 0]), null, 'on the far edge: the slice is half-open');
    assert.deepEqual(P.rayPlane(plane, N, [0.25, 9, 31.75], [0, -1, 0]) && [0, 31], [0, 31]);
    // The cut-away.
    assert.equal(P.cutSide(plane, [0, 5.6, 0]), 1); assert.equal(P.cutSide(plane, [0, 5.4, 0]), -1);
    assert.equal(P.hiddenBy(plane, 1, [0, 6, 0]), true); assert.equal(P.hiddenBy(plane, 1, [0, 5, 0]), false);
    assert.equal(P.hiddenBy(plane, -1, [0, 4, 0]), true); assert.equal(P.hiddenBy(plane, -1, [0, 5, 0]), false);
    assert.equal(P.clampK(32, -3), 0); assert.equal(P.clampK(32, 40), 31);
  },
  raycast(P){
    const r = rng(3), N = 32;
    for (let gI = 0; gI < 6; gI++){
      const g = randomGrid(P, N, r);
      const solids = [];
      for (let i = 0; i < g.cells.length; i++) if (g.cells[i]) solids.push([i % N, (i / N | 0) % N, i / (N * N) | 0]);
      for (let i = 0; i < 150; i++){
        const inside = r() < 0.3;
        const o = inside ? [r() * N, r() * N, r() * N] : [0, 1, 2].map(() => -N + r() * 3 * N);
        let d = [r() - 0.5, r() - 0.5, r() - 0.5];
        if (!inside){ const c = [r() * N, r() * N, r() * N]; d = c.map((v, a) => v - o[a]); }
        const l = Math.hypot(...d); d = d.map(x => x / l);
        const cut = r() < 0.4 ? { plane: P.createPlane(int(r, 3), int(r, N)), side: r() < 0.5 ? 1 : -1 } : null;
        const hidden = cut ? p => P.hiddenBy(cut.plane, cut.side, p) : null;
        // Brute force: every visible solid cell's box, the least entry t ≥ 0 (0 when o is inside it).
        let best = Infinity, bestCells = [];
        for (const c of solids){
          if (hidden && hidden(c)) continue;
          let t0 = -Infinity, t1 = Infinity;
          for (let a = 0; a < 3; a++){
            if (d[a] === 0){ if (o[a] < c[a] || o[a] >= c[a] + 1){ t0 = Infinity; } continue; }
            let ta = (c[a] - o[a]) / d[a], tb = (c[a] + 1 - o[a]) / d[a];
            if (ta > tb) [ta, tb] = [tb, ta];
            t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
          }
          if (t0 > t1 || t1 < 0) continue;
          const te = Math.max(0, t0);
          if (te < best - 1e-9){ best = te; bestCells = [c]; } else if (Math.abs(te - best) <= 1e-9) bestCells.push(c);
        }
        const h = P.raycast(g, o, d, hidden);
        if (!bestCells.length){ assert.equal(h, null, `a miss came back as ${h && h.cell}`); continue; }
        assert.ok(h, `missed ${bestCells[0]} at t ${best} (o ${o}, d ${d})`);
        assert.ok(bestCells.some(c => keyOf(c) === keyOf(h.cell)), `hit ${h.cell}, brute force ${bestCells.map(keyOf).join(' | ')}`);
        assert.ok(Math.abs(h.t - best) < 1e-7, `t ${h.t} vs ${best}`);
        // The normal: the face it entered by, pointing back at the eye (none from inside).
        if (best > 0){
          const ax = h.normal.findIndex(n => n !== 0);
          assert.ok(ax >= 0, 'a hit from outside has a normal');
          assert.equal(h.normal[ax], d[ax] > 0 ? -1 : 1);
          const face = h.cell[ax] + (d[ax] > 0 ? 0 : 1);
          assert.ok(Math.abs(o[ax] + d[ax] * h.t - face) < 1e-6, 'the hit point is on that face');
        }
      }
    }
  },
  /* The bricks: each level's count and occ against a count of their own, after
     random writes, strokes, undo and redo, and after createGrid over cells
     written by hand (recount). Then the ray over sparse grids, where most
     bricks are empty and a skip that went wrong would show, against the
     same brute force as above: blobs only at 64³, rays from anywhere, rays
     along brick faces and corners (whole-number origins, axis-aligned and
     45° directions, where the exit's ties are), and the step count: a
     ray across an empty 256³ cube takes one step a brick. */
  bricks(P){
    const r = rng(11);
    // Each level's counts by division, at sizes 4 and 16 written here.
    const own = (g, B) => {
      const N = g.N, nb = N / B, n = new Array(nb ** 3).fill(0);
      for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
        if (g.cells[x + N * (y + N * z)]) n[Math.floor(x / B) + nb * (Math.floor(y / B) + nb * Math.floor(z / B))]++;
      return n;
    };
    const same = (g, why) => {
      assert.deepEqual(g.levels.map(L => 1 << L.shift), [4, 16], 'the levels are 4³ and 16³, fine first');
      for (const L of g.levels){
        const n = own(g, 1 << L.shift);
        for (let b = 0; b < n.length; b++){
          assert.equal(L.count[b], n[b], `${why}: ${1 << L.shift}³ brick ${b} counts ${L.count[b]}, has ${n[b]}`);
          assert.equal(L.occ[b], n[b] ? 255 : 0, `${why}: ${1 << L.shift}³ brick ${b} occ ${L.occ[b]} with ${n[b]} voxels`);
        }
      }
    };
    for (const N of [32, 64]){
      const g = P.createGrid(N), h = P.createHistory();
      same(g, 'empty');
      for (let k = 0; k < 30; k++){
        const s = P.createStroke(g), c = [int(r, N), int(r, N), int(r, N)], R = 1 + int(r, 6), v = r() < 0.4 ? 0 : P.cellRgb(int(r, 256), 9, 9);
        for (let z = c[2] - R; z <= c[2] + R; z++) for (let y = c[1] - R; y <= c[1] + R; y++) for (let x = c[0] - R; x <= c[0] + R; x++)
          if (P.inside(N, x, y, z)) P.strokeWrite(s, P.indexOf(N, x, y, z), v);
        h.push(P.endStroke(s));
        if (r() < 0.3) h.undo(g);
        if (r() < 0.2) h.redo(g);
      }
      same(g, `strokes at ${N}`);
      while (h.undo(g));
      same(g, `all undone at ${N}`);
      const cells = new Uint32Array(N ** 3);
      for (let i = 0; i < 40; i++) cells[int(r, N ** 3)] = 0xff000001;
      // And a solid 6³ block, so a brick holds many (a coarse count is voxels, not bricks).
      for (let z = 3; z < 9; z++) for (let y = 3; y < 9; y++) for (let x = 3; x < 9; x++) cells[x + N * (y + N * z)] = 0xff000002;
      same(P.createGrid(N, cells), `createGrid over cells at ${N}`);
    }
    const N = 64;
    for (let gI = 0; gI < 5; gI++){
      const g = randomGrid(P, N, r, 0), solids = [];
      for (let i = 0; i < g.cells.length; i++) if (g.cells[i]) solids.push([i % N, (i / N | 0) % N, i / (N * N) | 0]);
      for (let i = 0; i < 250; i++){
        let o, d;
        const kind = i % 3;
        if (kind === 0){ o = [0, 1, 2].map(() => -N + r() * 3 * N); const c = [r() * N, r() * N, r() * N]; d = c.map((v, a) => v - o[a]); }
        else if (kind === 1){ o = [0, 1, 2].map(() => 8 * int(r, 13) - 16 + (r() < 0.5 ? 0.5 : 7.5)); d = [0, 1, 2].map(() => [-1, 0, 1][int(r, 3)]); if (!d.some(x => x)) d[int(r, 3)] = 1; }
        else { o = [r() * N, r() * N, r() * N]; d = [r() - 0.5, r() - 0.5, r() - 0.5]; }
        const l = Math.hypot(...d); d = d.map(x => x / l);
        const cut = r() < 0.4 ? { plane: P.createPlane(int(r, 3), int(r, N)), side: r() < 0.5 ? 1 : -1 } : null;
        const hidden = cut ? p => P.hiddenBy(cut.plane, cut.side, p) : null;
        // Each visible solid cell's entry t, and whether the ray crosses it (t0 < t1) or only touches it
        // along an edge or at its far face (t0 = t1, or t1 = 0), which the exact-tie rays do.
        let best = Infinity, bestCells = [];
        const touched = new Map();
        for (const c of solids){
          if (hidden && hidden(c)) continue;
          let t0 = -Infinity, t1 = Infinity;
          for (let a = 0; a < 3; a++){
            if (d[a] === 0){ if (o[a] < c[a] || o[a] >= c[a] + 1){ t0 = Infinity; } continue; }
            let ta = (c[a] - o[a]) / d[a], tb = (c[a] + 1 - o[a]) / d[a];
            if (ta > tb) [ta, tb] = [tb, ta];
            t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
          }
          if (t0 > t1 + 1e-12 || t1 < 0) continue;
          const te = Math.max(0, t0);
          touched.set(keyOf(c), te);
          if (t0 >= t1 - 1e-12 || t1 <= 1e-12) continue;
          if (te < best - 1e-9){ best = te; bestCells = [c]; } else if (Math.abs(te - best) <= 1e-9) bestCells.push(c);
        }
        const h = P.raycast(g, o, d, hidden);
        const why = `(o ${o}, d ${d})`;
        if (kind === 1){
          // Through cell corners exactly, the step's tie order may take a cell the ray only touches. Then:
          // a solid cell it touches, at that cell's own entry, with no cell crossed before it.
          if (h){
            assert.ok(touched.has(keyOf(h.cell)), `sparse tie: hit ${h.cell}, which the ray doesn't touch ${why}`);
            assert.ok(Math.abs(h.t - touched.get(keyOf(h.cell))) < 1e-7, `sparse tie: t ${h.t} vs its entry ${touched.get(keyOf(h.cell))} ${why}`);
            assert.ok(h.t <= best + 1e-7, `sparse tie: hit ${h.cell} at ${h.t}, past ${bestCells.map(keyOf)} at ${best} ${why}`);
          } else assert.ok(!bestCells.length, `sparse tie: missed ${bestCells[0]} at t ${best} ${why}`);
          continue;
        }
        // Off the ties, the skip changes nothing: the same ray with every brick marked full (the plain march) hits the same cell.
        const plain = P.raycast({ ...g, levels: g.levels.map(L => ({ ...L, occ: new Uint8Array(L.occ.length).fill(255) })) }, o, d, hidden);
        assert.deepEqual(h && h.cell, plain && plain.cell, `sparse: the skip hit ${h && h.cell}, the plain march ${plain && plain.cell} ${why}`);
        if (!bestCells.length){ assert.equal(h, null, `sparse: a miss came back as ${h && h.cell} ${why}`); continue; }
        assert.ok(h, `sparse: missed ${bestCells[0]} at t ${best} ${why}`);
        assert.ok(bestCells.some(c => keyOf(c) === keyOf(h.cell)), `sparse: hit ${h.cell}, brute force ${bestCells.map(keyOf).join(' | ')} ${why}`);
        assert.ok(Math.abs(h.t - best) < 1e-7, `sparse: t ${h.t} vs ${best}`);
      }
    }
    // The steps: one a 16³ brick across an empty cube (at most 3 · 16 + 3 on a diagonal), and the same
    // ray finds a voxel in the far corner by the 4³ bricks of the last 16³ one (at most 3 · 4 + 3 more)
    // and the cells of the last 4³ one (3 · 4 more).
    const g = P.createGrid(256), st = {}, diag = [1, 1, 1].map(x => x / Math.sqrt(3));
    assert.equal(P.raycast(g, [-1, -0.5, -0.25], diag, null, st), null);
    assert.ok(st.steps <= 3 * 16 + 3, `an empty 256³ diagonal took ${st.steps} steps (one a 16³ brick is at most 51)`);
    P.writeCell(g, P.indexOf(256, 254, 254, 255), 0xff0000ff);
    const far = P.raycast(g, [-1, -0.5, -0.25], diag, null, st);
    assert.deepEqual(far && far.cell, [254, 254, 255]);
    assert.ok(st.steps <= 3 * 16 + 3 + 3 * 4 + 3 + 3 * 4, `the far corner took ${st.steps} steps`);
    assert.equal(P.raycast(g, [3.5, 300, 3.5], [0, -1, 0], null, st), null);
    assert.equal(st.steps, 16, 'straight down an empty column: 16 bricks');
    // Dots (0.2% of cells) leave most 16³ bricks occupied: the 4³ level still skips, well under a cell a step.
    const dots = P.createGrid(256), q = rng(5);
    for (let i = 0; i < 256 ** 3 * 0.002; i++) P.writeCell(dots, int(q, 256 ** 3), 0xff0000ff);
    let steps = 0, cellsCrossed = 0;
    for (let i = 0; i < 40; i++){
      const o = [-1, q() * 256, q() * 256], d = [1, (q() - 0.5) * 0.6, (q() - 0.5) * 0.6], l = Math.hypot(...d);
      const h = P.raycast(dots, o, d.map(x => x / l), null, st);
      steps += st.steps;
      cellsCrossed += h ? h.cell[0] : 256;
    }
    assert.ok(steps < cellsCrossed / 2, `on dots the march took ${steps} steps for ${cellsCrossed} cells along x`);
  },
  stamp(P){
    assert.deepEqual([1, 2, 3, 4, 5].map(s => P.stampOf(s, true).length), [1, 4, 5, 12, 21]);
    for (let s = 1; s <= 12; s++){
      assert.equal(P.stampOf(s, false).length, s * s);
      const st = P.stampOf(s, true), set = new Set(st.map(keyOf)), lo = -Math.floor((s - 1) / 2), hi = lo + s - 1;
      // Symmetric under the square's eight turns about its middle.
      for (const [i, j] of st){
        for (const [a, b] of [[hi + lo - i, j], [i, hi + lo - j], [j, i]]) assert.ok(set.has(keyOf([a, b])), `size ${s}: ${i},${j} without ${a},${b}`);
        assert.ok(i >= lo && i <= hi && j >= lo && j <= hi);
      }
      assert.equal(set.size, st.length);
    }
  },
  lines(P){
    const r = rng(4);
    for (let i = 0; i < 400; i++){
      const [u0, v0, u1, v1] = [int(r, 40) - 5, int(r, 40) - 5, int(r, 40) - 5, int(r, 40) - 5];
      const cells = P.lineCells(u0, v0, u1, v1);
      assert.deepEqual(cells[0], [u0, v0]); assert.deepEqual(cells[cells.length - 1], [u1, v1]);
      assert.equal(cells.length, Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)) + 1);
      const len = Math.hypot(u1 - u0, v1 - v0) || 1;
      for (let j = 0; j < cells.length; j++){
        const [u, v] = cells[j];
        if (j){ const [pu, pv] = cells[j - 1]; assert.ok(Math.abs(u - pu) <= 1 && Math.abs(v - pv) <= 1 && (u !== pu || v !== pv), 'a step is to an 8-neighbour'); }
        // Within half a cell of the line, measured across the major axis.
        const off = Math.abs((u - u0) * (v1 - v0) - (v - v0) * (u1 - u0)) / len, major = Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)) / len;
        assert.ok(off <= 0.5 / major + 1e-9, `(${u}, ${v}) is ${off} off the line`);
      }
    }
  },
  shapes(P){
    const r = rng(5);
    for (let i = 0; i < 160; i++){
      const kind = r() < 0.5 ? 'rect' : 'ellipse', [u0, v0, u1, v1] = [int(r, 30), int(r, 30), int(r, 30), int(r, 30)], thick = 1 + int(r, 4);
      const ua = Math.min(u0, u1), va = Math.min(v0, v1), w = Math.abs(u1 - u0) + 1, h = Math.abs(v1 - v0) + 1;
      // In the shape: the rectangle's every cell; the ellipse's cells whose centres are in it.
      const inS = (u, v) => {
        if (u < ua || v < va || u >= ua + w || v >= va + h) return false;
        if (kind === 'rect') return true;
        const x = (u + 0.5 - ua - w / 2) / (w / 2), y = (v + 0.5 - va - h / 2) / (h / 2);
        return x * x + y * y <= 1 + 1e-9;
      };
      const want = [];
      for (let v = va; v < va + h; v++) for (let u = ua; u < ua + w; u++) if (inS(u, v)) want.push([u, v]);
      assert.equal(firstDiff(sorted(P.shapeCells(kind, u0, v0, u1, v1, { filled: true })), sorted(want)), null, `${kind} filled`);
      // The outline: shape cells within `thick` (Manhattan) of a cell outside it.
      const outline = want.filter(([u, v]) => {
        for (let du = -thick; du <= thick; du++) for (let dv = -thick + Math.abs(du); dv <= thick - Math.abs(du); dv++) if (!inS(u + du, v + dv)) return true;
        return false;
      });
      assert.equal(firstDiff(sorted(P.shapeCells(kind, u0, v0, u1, v1, { thick })), sorted(outline)), null, `${kind} ${w}×${h} outline ${thick}`);
    }
    // A rectangle's one-cell outline is its perimeter.
    assert.equal(P.shapeCells('rect', 0, 0, 9, 5).length, 2 * 10 + 2 * 6 - 4);
    // Shift: lines snap to 45°, boxes to squares.
    const r2 = rng(6);
    for (let i = 0; i < 200; i++){
      const [u0, v0, u1, v1] = [int(r2, 40), int(r2, 40), int(r2, 40), int(r2, 40)];
      const [a, b] = P.constrain('line', u0, v0, u1, v1), du = a - u0, dv = b - v0;
      assert.ok(du === 0 || dv === 0 || Math.abs(du) === Math.abs(dv), 'a line snaps to the eight directions');
      // To the nearest of them by angle (a drag of length 0 stays put).
      if (u1 !== u0 || v1 !== v0){
        const ang = Math.atan2(v1 - v0, u1 - u0), dirs = Array.from({ length: 8 }, (_, k) => k * Math.PI / 4 - Math.PI);
        const off = x => Math.abs(Math.atan2(Math.sin(x - ang), Math.cos(x - ang)));
        const best = Math.min(...dirs.map(off)), got = Math.atan2(dv, du);
        assert.ok(off(got) <= best + 1e-9, `(${u1 - u0}, ${v1 - v0}) snapped to (${du}, ${dv})`);
      }
      const [c, d] = P.constrain('box', u0, v0, u1, v1);
      assert.equal(Math.abs(c - u0), Math.abs(d - v0));
      assert.equal(Math.abs(c - u0), Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)));
    }
  },
  flood(P){
    const r = rng(7), N = 32;
    for (let i = 0; i < 30; i++){
      const g = P.createGrid(N), plane = P.createPlane(int(r, 3), int(r, N)), cols = [0, P.cellRgb(9, 9, 9), P.cellRgb(200, 0, 0)];
      for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) P.writeCell(g, P.planeIndex(g, plane, u, v), cols[r() < 0.55 ? 0 : 1 + int(r, 2)]);
      const u = int(r, N), v = int(r, N), want = g.cells[P.planeIndex(g, plane, u, v)];
      // Relaxation: grow the set by 4-neighbours of the same value until it stops.
      const inSet = new Uint8Array(N * N); inSet[u + N * v] = 1;
      for (let changed = true; changed;){
        changed = false;
        for (let b = 0; b < N; b++) for (let a = 0; a < N; a++){
          if (inSet[a + N * b] || g.cells[P.planeIndex(g, plane, a, b)] !== want) continue;
          if ((a > 0 && inSet[a - 1 + N * b]) || (a < N - 1 && inSet[a + 1 + N * b]) || (b > 0 && inSet[a + N * (b - 1)]) || (b < N - 1 && inSet[a + N * (b + 1)])){ inSet[a + N * b] = 1; changed = true; }
        }
      }
      const oracle = [];
      for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) if (inSet[a + N * b]) oracle.push([a, b]);
      assert.equal(firstDiff(sorted(P.floodCells(g, plane, u, v)), sorted(oracle)), null);
    }
  },
  footprint(P){
    const r = rng(8), N = 32;
    for (let i = 0; i < 60; i++){
      const mirror = { u: r() < 0.5, v: r() < 0.5 }, fp = P.createFootprint(N, mirror), raw = [];
      for (let j = 0; j < 20; j++){ const c = [int(r, N + 8) - 4, int(r, N + 8) - 4]; raw.push(c); fp.add(...c); }
      const want = new Set();
      for (const [u, v] of raw) for (const [a, b] of [[u, v], mirror.u && [N - 1 - u, v], mirror.v && [u, N - 1 - v], mirror.u && mirror.v && [N - 1 - u, N - 1 - v]].filter(Boolean))
        if (a >= 0 && b >= 0 && a < N && b < N) want.add(keyOf([a, b]));
      assert.equal(firstDiff(sorted(fp.cells), [...want].sort()), null);
    }
    // A drag: the stamp at every Bresenham cell between the samples.
    const fp = P.createFootprint(N), st = P.stampOf(3);
    P.strokeLine(fp, 2, 2, 9, 5, st);
    const want = new Set();
    for (const [u, v] of P.lineCells(2, 2, 9, 5)) for (const [i, j] of st) want.add(keyOf([u + i, v + j]));
    assert.equal(firstDiff(sorted(fp.cells), [...want].sort()), null);
  },
  strokes(P){
    const r = rng(9), N = 32;
    for (let run = 0; run < 8; run++){
      const g = randomGrid(P, N, r, 0.02), start = g.cells.slice(), h = P.createHistory(), plane = P.createPlane(int(r, 3), int(r, N));
      P.takeDirty(g);
      const ends = [];
      for (let s = 0; s < 12; s++){
        const st = P.createStroke(g), before = g.cells.slice(), op = ['paint', 'erase', 'recolour'][int(r, 3)], colour = P.cellRgb(int(r, 256), int(r, 256), int(r, 256));
        const cells = P.shapeCells('rect', int(r, N), int(r, N), int(r, N), int(r, N), { filled: r() < 0.5 });
        P.applyCells(st, plane, cells, op, colour);
        // Each op by its rule.
        for (const [u, v] of cells){
          const i = P.planeIndex(g, plane, u, v);
          const want = op === 'paint' ? colour : op === 'erase' ? 0 : before[i] ? colour : 0;
          assert.equal(g.cells[i], want, `${op} at ${u},${v}`);
        }
        // The dirty box holds every changed cell.
        const d = P.takeDirty(g);
        for (let i = 0; i < N ** 3; i++) if (g.cells[i] !== before[i]){
          const p = [i % N, (i / N | 0) % N, i / (N * N) | 0];
          assert.ok(d && p.every((x, a) => x >= d.lo[a] && x < d.hi[a]), `cell ${p} changed outside the dirty box`);
        }
        assert.equal(g.count, g.cells.reduce((n, c) => n + (c ? 1 : 0), 0), 'the running count');
        // A stroke that changed nothing (a recolour over air) makes no entry, and no step to redo.
        const e = P.endStroke(st);
        if (e){ h.push(e); ends.push(g.cells.slice()); }
      }
      const end = g.cells.slice();
      while (h.undo(g));
      assert.equal(firstDiff(g.cells, start), null, 'undone to the start');
      assert.equal(g.count, start.reduce((n, c) => n + (c ? 1 : 0), 0));
      for (let s = 0; s < 3; s++) h.redo(g);
      assert.equal(firstDiff(g.cells, ends[2]), null, 'redone three');
      while (h.redo(g));
      assert.equal(firstDiff(g.cells, end), null, 'redone to the end');
    }
    // A stroke that ends where it started makes no entry.
    const g = P.createGrid(32), st = P.createStroke(g), plane = P.createPlane(1, 3);
    P.applyCells(st, plane, [[1, 1], [2, 2]], 'paint', P.cellRgb(1, 2, 3));
    P.applyCells(st, plane, [[1, 1], [2, 2]], 'erase');
    assert.equal(P.endStroke(st), null);
    // A new stroke after an undo forgets the redo; the cell limit drops the oldest.
    const h = P.createHistory({ cellLimit: 10 });
    for (let s = 0; s < 4; s++){ const t = P.createStroke(g); P.applyCells(t, plane, [[s, 0], [s, 1], [s, 2], [s, 3]], 'paint', P.cellRgb(5, 5, s)); h.push(P.endStroke(t)); }
    assert.equal(h.depth, 2, 'twelve cells over a limit of ten: the oldest two go');
    h.undo(g); assert.ok(h.canRedo);
    { const t = P.createStroke(g); P.applyCells(t, plane, [[9, 9]], 'paint', P.cellRgb(1, 1, 1)); h.push(P.endStroke(t)); }
    assert.ok(!h.canRedo);
  },
  slices(P){
    const r = rng(10), N = 32;
    for (let i = 0; i < 6; i++){
      const g = randomGrid(P, N, r, 0.05), plane = P.createPlane(int(r, 3), 1 + int(r, N - 2)), before = g.cells.slice();
      const to = plane.k + (r() < 0.5 ? 1 : -1), st = P.createStroke(g);
      P.copySlice(st, plane, plane.k, to);
      for (let v = 0; v < N; v++) for (let u = 0; u < N; u++){
        assert.equal(g.cells[P.planeIndex(g, { axis: plane.axis, k: to }, u, v)], before[P.planeIndex(g, plane, u, v)]);
      }
      for (let j = 0; j < N ** 3; j++){ const p = [j % N, (j / N | 0) % N, j / (N * N) | 0]; if (p[plane.axis] !== to) assert.equal(g.cells[j], before[j], 'only the target layer moves'); }
      P.clearSlice(st, plane);
      for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) assert.equal(g.cells[P.planeIndex(g, plane, u, v)], 0);
    }
    // planeOfFace: the face's axis, the layer outside it, or through the cell.
    assert.deepEqual(P.planeOfFace({ cell: [4, 7, 9], normal: [0, 1, 0] }), { axis: 1, k: 8 });
    assert.deepEqual(P.planeOfFace({ cell: [4, 7, 9], normal: [-1, 0, 0] }), { axis: 0, k: 3 });
    assert.deepEqual(P.planeOfFace({ cell: [4, 7, 9], normal: [0, 0, -1] }, true), { axis: 2, k: 9 });
    assert.equal(P.planeOfFace({ cell: [4, 7, 9], normal: [0, 0, 0] }), null);
  },
};

/* Extrude: a layer carried ahead (Matte), and a tool's cells on `depth` layers. */
CHECKS.extrude = P => {
  const r = rng(31), N = 32;
  for (let n = 0; n < 40; n++){
    const g = randomCells(P, N, r), plane = P.createPlane(int(r, 3), int(r, N)), count = 1 + int(r, 10), dir = r() < 0.5 ? 1 : -1, before = g.cells.slice(), st = P.createStroke(g);
    const last = P.extrudeLayer(st, plane, count, dir);
    const want = Math.max(0, Math.min(N - 1, plane.k + dir * count));
    assert.equal(last, want, 'the last layer reached');
    for (let i = 0; i < N ** 3; i++){
      const p = [i % N, (i / N | 0) % N, i / (N * N) | 0], k = p[plane.axis], ahead = (k - plane.k) * dir;
      const src = before[i + (plane.k - k) * [1, N, N * N][plane.axis]];
      // A layer ahead within reach takes the source's voxel where there is one, and keeps its own elsewhere.
      const expect = ahead >= 1 && ahead <= count && src ? src : before[i];
      if (g.cells[i] !== expect){ assert.fail(`extrude: cell ${p} is ${g.cells[i]}, want ${expect}`); }
    }
    // applyDeep: the cells on `depth` layers from the plane, stepping dir, clipped at the slice's end.
    const h = P.createGrid(N), s2 = P.createStroke(h), depth = 1 + int(r, 6), cells = [[int(r, N), int(r, N)], [int(r, N), int(r, N)]], c = P.cellRgb(9, 99, 199);
    P.applyDeep(s2, plane, cells, 'paint', c, depth, dir);
    let got = 0;
    for (let i = 0; i < N ** 3; i++) if (h.cells[i]) got++;
    const layers = [...Array(depth).keys()].map(i => plane.k + dir * i).filter(k => k >= 0 && k < N);
    const distinct = new Set(cells.map(([u, v]) => u + N * v)).size;
    assert.equal(got, layers.length * distinct, 'depth: every layer, no more');
    for (const k of layers) for (const [u, v] of cells) assert.equal(h.cells[P.planeIndex(h, { axis: plane.axis, k }, u, v)], c);
  }
};

/* The custom brush (DPaint's), its transforms, its stamps and RGBA. */
CHECKS.brush = P => {
  const r = rng(21), N = 32;
  const randomBrush = (w, h, fill = 0.6) => P.createBrush(w, h, Uint32Array.from({ length: w * h }, () => r() < fill ? P.cellRgb(int(r, 256), int(r, 256), int(r, 256)) : 0));
  const pixel = (b, x, y) => b.px[x + b.w * y];
  for (let n = 0; n < 40; n++){
    const b = randomBrush(1 + int(r, 9), 1 + int(r, 9));
    // Flips: each cell to its mirror place, and twice is the brush.
    const fx = P.flipX(b), fy = P.flipY(b), ro = P.rotate(b);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++){
      assert.equal(pixel(fx, b.w - 1 - x, y), pixel(b, x, y), 'flip x');
      assert.equal(pixel(fy, x, b.h - 1 - y), pixel(b, x, y), 'flip y');
      // Clockwise: the top row becomes the right column, read downward.
      assert.equal(pixel(ro, b.h - 1 - y, x), pixel(b, x, y), 'rotate clockwise');
    }
    assert.equal(ro.w, b.h); assert.equal(ro.h, b.w);
    let four = b; for (let k = 0; k < 4; k++) four = P.rotate(four);
    assert.equal(firstDiff(four.px, b.px), null, 'four quarter turns');
    // Double then halve is the brush (every 2 × 2 block one cell).
    const d = P.stretch(b, 2, 2);
    assert.equal(d.w, 2 * b.w); assert.equal(firstDiff(P.halve(d).px, b.px), null, 'halve undoes double');
    // Halve keeps a block solid when any of its four is (a thin line survives).
    const hv = P.halve(b);
    for (let y = 0; y < hv.h; y++) for (let x = 0; x < hv.w; x++){
      const four = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => (2 * x + a < b.w && 2 * y + c < b.h) ? pixel(b, 2 * x + a, 2 * y + c) : 0);
      assert.equal(pixel(hv, x, y), four.find(v => v) ?? 0, 'halve: the first solid of the block');
    }
    // RGBA out and in is the brush; alpha 128 is solid, 127 air.
    const rgba = P.brushToRGBA(b);
    for (let i = 0; i < b.px.length; i++) assert.equal(rgba[4 * i + 3], b.px[i] ? 255 : 0);
    assert.equal(firstDiff(P.brushFromRGBA(b.w, b.h, rgba).px, b.px), null, 'RGBA round trip');
    // Handles: the middle as stampOf's, or the named corner, kept through a turn.
    for (const mode of P.HANDLES){
      const h = P.placeHandle(P.createBrush(b.w, b.h, b.px.slice()), mode), want = { centre: [Math.floor((b.w - 1) / 2), Math.floor((b.h - 1) / 2)], tl: [0, 0], tr: [b.w - 1, 0], br: [b.w - 1, b.h - 1], bl: [0, b.h - 1] }[mode];
      assert.deepEqual(h.handle, want, mode);
      assert.equal(P.rotate(h).handleMode, mode);
    }
  }
  const edge = P.brushFromRGBA(2, 1, Uint8ClampedArray.of(9, 8, 7, 128, 9, 8, 7, 127));
  assert.deepEqual(Array.from(edge.px), [P.cellRgb(9, 8, 7), 0]);
  // fitBrush: halved until it fits.
  const big = P.fitBrush(P.createBrush(600, 10), 256);
  assert.deepEqual([big.brush.w, big.brush.h, big.halvings], [150, 3, 2]);

  // The modes, as stamps: matte the solid cells with their own values, color without, replace all.
  const b = randomBrush(5, 4, 0.5), plane = P.createPlane(1, 0), solid = b.px.filter(c => c).length;
  const m = P.brushStamp(b, plane, 'matte'), c = P.brushStamp(b, plane, 'color'), rp = P.brushStamp(b, plane, 'replace');
  assert.equal(m.length, solid); assert.ok(m.every(e => e.length === 3 && e[2]));
  assert.equal(c.length, solid); assert.ok(c.every(e => e.length === 2));
  assert.equal(rp.length, 20); assert.equal(rp.filter(e => e[2] === 0).length, 20 - solid);

  // The slice panel's image: row 0 is the top as drawn (v = N − 1 where v is y, else v = 0).
  for (let axis = 0; axis < 3; axis++){
    const g = randomCells(P, N, r), pl = P.createPlane(axis, int(r, N)), whole = P.pickUp(g, pl, 0, 0, N - 1, N - 1);
    const top = axis === 1 ? 0 : N - 1;
    for (let u = 0; u < N; u++) assert.equal(whole.px[u], g.cells[P.planeIndex(g, pl, u, top)], `axis ${axis}: row 0 is the top of the panel`);
  }
  // Picked up on one plane, put down on another: the same picture there.
  let crossed = 0;
  for (let n = 0; n < 30; n++){
    const g = randomCells(P, N, r), from = P.createPlane(int(r, 3), int(r, N)), to = P.createPlane(int(r, 3), int(r, N));
    const u0 = int(r, N - 8), v0 = int(r, N - 8), brush = P.pickUp(g, from, u0, v0, u0 + 1 + int(r, 7), v0 + 1 + int(r, 7), P.HANDLES[int(r, 5)]);
    const h = P.createGrid(N), st = P.createStroke(h), au = 8 + int(r, 16), av = 8 + int(r, 16), fp = P.createFootprint(N);
    fp.stamp(au, av, P.brushStamp(brush, to, 'replace'));
    P.applyCells(st, to, fp.cells, 'paint', P.cellRgb(1, 1, 1));
    // Where the handle landed: the brush's corners in (u, v) on `to`.
    const flip = P.imageFlip(to), [hx, hy] = brush.handle, ua = au - hx, vTop = flip ? av + hy : av - hy;
    const back = P.pickUp(h, to, ua, flip ? vTop - (brush.h - 1) : vTop, ua + brush.w - 1, flip ? vTop : vTop + brush.h - 1);
    if (ua < 0 || ua + brush.w > N || Math.min(vTop, flip ? vTop - brush.h + 1 : vTop + brush.h - 1) < 0 || Math.max(vTop, flip ? vTop - brush.h + 1 : vTop + brush.h - 1) >= N) continue;
    assert.equal(firstDiff(back.px, brush.px), null, `axis ${from.axis} → ${to.axis}: the same picture`);
    crossed++;
  }
  assert.ok(crossed >= 25, `only ${crossed} of 30 brushes landed whole`);

  // Values in footprints and applyCells: a later stamp's value wins; paint writes air,
  // recolour never writes air and only over voxels, erase writes air whatever the value.
  const fp = P.createFootprint(N), A = P.cellRgb(1, 2, 3), B = P.cellRgb(4, 5, 6);
  fp.add(3, 3, A); fp.add(3, 3, B); fp.add(4, 3, 0);
  assert.deepEqual(fp.cells, [[3, 3, B], [4, 3, 0]]);
  const g = P.createGrid(N), pl = P.createPlane(2, 4), st = P.createStroke(g), at = (u, v) => g.cells[P.planeIndex(g, pl, u, v)];
  P.applyCells(st, pl, [[1, 1], [2, 1]], 'paint', A);
  P.applyCells(st, pl, [[1, 1, 0], [3, 1, B]], 'paint', A);
  assert.deepEqual([at(1, 1), at(2, 1), at(3, 1)], [0, A, B]);
  P.applyCells(st, pl, [[2, 1, 0], [3, 1, A], [5, 1, A]], 'recolour', B);
  assert.deepEqual([at(2, 1), at(3, 1), at(5, 1)], [A, A, 0]);
  P.applyCells(st, pl, [[2, 1, B]], 'erase', B);
  assert.equal(at(2, 1), 0);
};
function randomCells(P, N, r){
  const g = P.createGrid(N);
  for (let i = 0; i < N ** 3 / 3; i++) P.writeCell(g, int(r, N ** 3), P.cellRgb(int(r, 256), int(r, 256), int(r, 256)));
  return g;
}

for (const [name, check] of Object.entries(CHECKS)) test(`paint-core: ${name}`, () => check(REAL));

/* Each mutant's text must occur exactly once in paint-core.js (CLAUDE.md). */
const MUTANTS = [
  ['snap', 'export const from6 = q => Math.round(q * 255 / 63);', 'export const from6 = q => q * 4 + (q >> 4);'],
  ['snap in cells', 'export const cellRgb = (r, g, b) => (0xff000000 | SNAP[r & 255] | SNAP[g & 255] << 8 | SNAP[b & 255] << 16) >>> 0;', 'export const cellRgb = (r, g, b) => (0xff000000 | (r & 255) | SNAP[g & 255] << 8 | SNAP[b & 255] << 16) >>> 0;'],
  ['extrude matte', 'for (let v = 0; v < N; v++) for (let u = 0; u < N; u++){ const c = g.cells[planeIndex(g, plane, u, v)]; if (c) src.push([u, v, c]); }', 'for (let v = 0; v < N; v++) for (let u = 0; u < N; u++){ const c = g.cells[planeIndex(g, plane, u, v)]; src.push([u, v, c]); }'],
  ['extrude reach', 'for (let i = 1; i <= n; i++){\n    const k = plane.k + dir * i;', 'for (let i = 1; i < n; i++){\n    const k = plane.k + dir * i;'],
  ['depth dir', 'const k = plane.k + dir * i;\n    if (k < 0 || k >= s.g.N) break;', 'const k = plane.k - dir * i;\n    if (k < 0 || k >= s.g.N) break;'],
  ['u/v table', 'export const U_AXIS = [2, 0, 0], V_AXIS = [1, 2, 1];', 'export const U_AXIS = [2, 0, 0], V_AXIS = [1, 2, 2];'],
  ['plane middle', 'const t = (plane.k + 0.5 - o[a]) / d[a];', 'const t = (plane.k - o[a]) / d[a];'],
  ['plane bounds', 'if (!(fu >= 0 && fv >= 0 && fu < N && fv < N)) return null;', 'if (!(fu >= 0 && fv >= 0 && fu <= N && fv < N)) return null;'],
  ['cut side', 'export const hiddenBy = (plane, side, p) => (p[plane.axis] - plane.k) * side > 0;', 'export const hiddenBy = (plane, side, p) => (p[plane.axis] - plane.k) * side >= 0;'],
  ['ray tie order', 'axis = tNext[0] < tNext[1] ? (tNext[0] < tNext[2] ? 0 : 2) : (tNext[1] < tNext[2] ? 1 : 2);', 'axis = tNext[0] < tNext[1] ? (tNext[0] < tNext[2] ? 0 : 2) : (tNext[1] < tNext[2] ? 2 : 1);'],
  ['ray entry', 'c[a] = Math.max(0, Math.min(N - 1, Math.floor(p)));', 'c[a] = Math.max(0, Math.min(N - 1, Math.round(p)));'],
  ['ray normal', 'if (axis >= 0) normal[axis] = -step[axis];', 'if (axis >= 0) normal[axis] = step[axis];'],
  ['ray hidden', "if (g.cells[indexOf(N, c[0], c[1], c[2])] && !(hidden && hidden(c))){", "if (g.cells[indexOf(N, c[0], c[1], c[2])]){"],
  ['stamp round', 'lim = r * r - r / 2, out = [];', 'lim = r * r, out = [];'],
  ['stamp centre', 'lo = -Math.floor((s - 1) / 2)', 'lo = -Math.floor(s / 2)'],
  ['bresenham', 'if (e2 >= dv){ e += dv; u += su; }', 'if (e2 >= dv){ e += dv; u += su; e += 0.5; }'],
  ['mirror both', 'if (mirror?.u && mirror?.v) put(N - 1 - u, N - 1 - v, value);', ''],
  ['ellipse', 'inShape[i + w * j] = x * x + y * y <= 1 + 1e-9 ? 1 : 0;', 'inShape[i + w * j] = x * x + y * y < 0.95 ? 1 : 0;'],
  ['outline 8-steps', 'if (outside(i - 1, j) || outside(i + 1, j) || outside(i, j - 1) || outside(i, j + 1)){ dist[i + w * j] = 1; queue.push(i + w * j); }',
    'if (outside(i - 1, j) || outside(i + 1, j) || outside(i, j - 1) || outside(i, j + 1) || outside(i - 1, j - 1)){ dist[i + w * j] = 1; queue.push(i + w * j); }'],
  ['outline thickness', 'const d = dist[i + w * j]; if (d && d <= thick)', 'const d = dist[i + w * j]; if (d && d < thick)'],
  ['constrain', 'if (b < a * T) return [u1, v0];', 'if (b < a * 0.6) return [u1, v0];'],
  ['flood value', 'if (g.cells[planeIndex(g, plane, nu, nv)] !== want) continue;', 'if (!g.cells[planeIndex(g, plane, nu, nv)] !== !want) continue;'],
  ['recolour', 'else if (g.cells[i] && value) strokeWrite(s, i, value);', 'else if (g.cells[i]) strokeWrite(s, i, value);'],
  ['latest value', 'if (at[i]) cells[at[i] - 1] = c; else at[i] = cells.push(c);', 'if (!at[i]) at[i] = cells.push(c);'],
  ['erase value', "value = op === 'erase' ? AIR : c.length > 2 ? c[2] : colour;", "value = c.length > 2 ? c[2] : op === 'erase' ? AIR : colour;"],
  ['image flip', 'export const imageFlip = plane => V_AXIS[plane.axis] === 1;', 'export const imageFlip = plane => V_AXIS[plane.axis] === 2;'],
  ['pick-up rows', 'px[x + w * y] = g.cells[planeIndex(g, plane, ua + x, flip ? vb - y : va + y)];', 'px[x + w * y] = g.cells[planeIndex(g, plane, ua + x, flip ? va + y : vb - y)];'],
  ['handle corner', ": [mode.includes('r') ? b.w - 1 : 0, mode[0] === 'b' ? b.h - 1 : 0];", ": [mode.includes('r') ? b.w - 1 : 0, mode[1] === 'b' ? b.h - 1 : 0];"],
  ['stamp rows', 'const i = x - hx, j = flip ? hy - y : y - hy;', 'const i = x - hx, j = y - hy;'],
  ['replace air', "if (!c && mode !== 'replace') continue;", 'if (!c) continue;'],
  ['color mode', "out.push(mode === 'color' ? [i, j] : [i, j, c]);", 'out.push([i, j, c]);'],
  ['flip y', 'export const flipY = b => remap(b, b.w, b.h, (x, y) => at(b, x, b.h - 1 - y));', 'export const flipY = b => remap(b, b.w, b.h, (x, y) => at(b, b.w - 1 - x, y));'],
  ['rotate way', 'export const rotate = b => remap(b, b.h, b.w, (x, y) => at(b, y, b.h - 1 - x));', 'export const rotate = b => remap(b, b.h, b.w, (x, y) => at(b, b.w - 1 - y, x));'],
  ['halve thin', 'if (sx < b.w && sy < b.h && at(b, sx, sy)) return at(b, sx, sy);', 'if (sx < b.w && sy < b.h) return at(b, sx, sy);'],
  ['alpha out', 'out[4 * i + 2] = c >>> 16 & 255; out[4 * i + 3] = 255; }', 'out[4 * i + 2] = c >>> 16 & 255; out[4 * i + 3] = 254; }'],
  ['alpha threshold', 'if (data[4 * i + 3] >= threshold) px[i]', 'if (data[4 * i + 3] > threshold) px[i]'],
  ['first old', 'if (!s.before.has(i)) s.before.set(i, s.g.cells[i]);', 's.before.set(i, s.g.cells[i]);'],
  ['undo order', 'for (let j = e.idx.length - 1; j >= 0; j--) writeCell(g, e.idx[j], e.old[j]);', 'for (let j = 0; j < e.idx.length; j++) writeCell(g, e.idx[j], e.nu[j]);'],
  ['count', "g.count += v ? 1 : -1;", "g.count += v ? 1 : 0;"],
  ['brick sizes', 'export const BRICK_SHIFTS = [2, 4];', 'export const BRICK_SHIFTS = [3, 4];'],
  ['brick of', 'export const brickOf = (L, x, y, z) => (x >> L.shift) + L.nb * ((y >> L.shift) + L.nb * (z >> L.shift));', 'export const brickOf = (L, x, y, z) => (x >> L.shift) + L.nb * ((z >> L.shift) + L.nb * (y >> L.shift));'],
  ['brick emptied', 'else if (--L.count[b] === 0) L.occ[b] = 0;', 'else --L.count[b];'],
  ['brick recount', 'for (let x = 0; x < N; x++, i++) if (cells[i]){ n++; F.count[row + (x >> F.shift)]++; }', 'for (let x = 0; x < N; x++, i++) if (cells[i]){ n++; }'],
  ['coarse recount', 'C.count[(x >> r) + C.nb * ((y >> r) + C.nb * (z >> r))] += F.count[b];', 'C.count[(x >> r) + C.nb * ((y >> r) + C.nb * (z >> r))] += F.count[b] ? 1 : 0;'],
  ['brick skip off', 'if (!L.occ[brickOf(L, c[0], c[1], c[2])]){', 'if (false){'],
  ['coarse only', 'const L = g.levels[1].occ[brickOf(g.levels[1], c[0], c[1], c[2])] ? g.levels[0] : g.levels[1];', 'const L = g.levels[1];'],
  ['brick exit face', '(lo[a] + hb + hb * step[a] - o[a]) / d[a]', '(lo[a] + size - o[a]) / d[a]'],
  // (Its tie order, < for <=, is equivalent: either way through an exact corner is a right answer.)
  ['brick exit axis', 'axis = tb[0] < tb[1] ? (tb[0] < tb[2] ? 0 : 2) : (tb[1] < tb[2] ? 1 : 2);', 'axis = tb[0] < tb[1] ? (tb[0] < tb[2] ? 0 : 2) : (tb[1] < tb[2] ? 2 : 1);'],
  ['brick exit carry', "c[a] = a === axis ? lo[a] + hb + hb * step[a] - (step[a] < 0 ? 1 : 0) :", "c[a] = a === axis ? Math.floor(o[a] + d[a] * t) :"],
  ['dirty box', 'if (x >= hi[0]) hi[0] = x + 1;', 'if (x > hi[0]) hi[0] = x;'],
  ['cell limit', 'while (undo.length > 1 && (undo.length > limit || cells > cellLimit)) cells -= size(undo.shift());', ''],
  ['copy slice', 'strokeWrite(s, planeIndex(s.g, dst, u, v), s.g.cells[planeIndex(s.g, src, u, v)]);', 'strokeWrite(s, planeIndex(s.g, dst, u, v), s.g.cells[planeIndex(s.g, src, v, u)]);'],
  ['face plane', 'return { axis, k: hit.cell[axis] + (through ? 0 : hit.normal[axis]) };', 'return { axis, k: hit.cell[axis] + (through ? 0 : 1) };'],
];

test('every mutant of paint-core is caught', { timeout: 600000 }, async t => {
  const src = readFileSync(SRC, 'utf8');
  for (const [k, [name, from, to]] of MUTANTS.entries()){
    assert.equal(src.split(from).length, 2, `mutant ${name}: its text must occur exactly once in paint-core.js`);
    const file = join(HERE, '..', `mutant-paint-${k}.js`);
    writeFileSync(file, src.replace(from, to));
    try {
      const M = await import(pathToFileURL(file).href);
      let caught = null;
      for (const [check, fn] of Object.entries(CHECKS)){
        try { fn(M); } catch (e){ caught = { check, message: String(e.message) }; break; }
      }
      assert.ok(caught, `mutant ${name} survived`);
      t.diagnostic(`mutant ${name}: ${caught.check}: ${caught.message.split('\n')[0]}`);
    } finally { rmSync(file, { force: true }); }
  }
});
