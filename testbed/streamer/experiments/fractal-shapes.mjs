/* The fractals of docs/fractal-plan.md, step 1: what each one is, as
   arithmetic, and the one cheap fact about a box the deep builds need.

   A shape lives in the box [−b, b]³. Voxel i of 2^D on an axis has its
   centre at (2i + 1 − R)·(b/R): an odd integer times one constant, so the
   mirror i → R − 1 − i negates the centre *exactly*, and the voxel grid
   carries the Oh symmetry the shape has, bit for bit (computing it as
   −b + (i + ½)·2b/R rounds the two sides differently). A voxel is solid
   when its centre is inside, the math world's rule (math-core's voxelize).

   Each shape gives:
   - inside(x, y, z): the voxel rule, 0 or 1.
   - de(x, y, z): an estimate of the distance from an outside point to the
     solid set, or 0 when the point is inside. The builder calls a cell
     empty when de at the middle of its voxel centres is more than κ times
     their half-diagonal. For the sphere and the octahedral IFS the bound is
     a true lower bound (proved in the comments); for the escape-time
     shapes it is the usual linearization, which can overestimate where
     the map stretches unevenly (the Mandelbulb's poles), so the sketch
     builds each shape again by brute force at a smaller D and holds the
     two DAGs equal, id for id (docs/fractal-plan.md, "Checks").
   - box(lo, hi): optionally, an exact answer for a box of voxel centres:
     0 (all out), 1 (all in) or −1 (can't tell). The Menger sponge has one;
     nothing else here can tell "all in" cheaply, which is the escape-time
     shapes' real cost: their insides are walked voxel by voxel.
   - sym: the order of the shape's symmetry group inside Oh, as I worked it
     out. It is the hypothesis: hashcons-findings §1 found Oh-labelled
     classes shrink a DAG by about |G|, and the sketch reads the root's
     stabilizer to check the order itself.

   No randomness, no state: the workers and the main thread build the same
   voxels. */

const SQRT3 = Math.sqrt(3);

/* ---- the Mandelbulb (White and Nylander) ---------------------------------
   p ← p^n + c in spherical form, z up, θ from +z, φ = atan2(y, x); the
   math world's bulb (math-shapes.js) without its scale. A point is in when
   |p| ≤ 2 at the top of each of `iters` steps.

   Symmetry, worked out: y → −y sends φ → −φ, and sin nφ → −sin nφ, so it
   holds for every n. x → −x sends φ → π − φ: cos nφ → (−1)^n cos nφ,
   which holds only for odd n; so does z → −z (θ → π − θ). A quarter turn
   about z (φ + π/2) turns the image by nπ/2, a quarter turn again only
   when n ≡ 1 (mod 4). So power 8 keeps one mirror (|G| = 2; its 7-fold
   turn is not in Oh) and power 9 keeps the square's D4h (|G| = 16).

   The power is taken without trig: with t = cos θ = z/r, cos nθ = T_n(t)
   and sin nθ = sin θ · U_(n−1)(t) (Chebyshev, by their recurrences), and
   e^(inφ) = ((x + iy)/ρ)^n by squaring, as is r^n. It is 3.8× faster than
   acos/atan2/sin/cos/pow (105 against ~400 ns a point at power 8), gives
   every voxel the trig form gives at R = 160 for both powers, and keeps
   the quarter turn exact: (x, y) → (−y, x) multiplies (x + iy) by i, and
   the squarings of i·w are ±w², ±w⁴ exactly, where atan2 + π/2 rounds.

   The distance: if the orbit first leaves the ball at step m, every point
   of the set has |f^m| ≤ 2, so the distance is about (r_m − 2)/dr_m with
   dr the running stretch. The usual dr ← n·r^(n−1)·dr + 1 is the radial
   stretch only, and the φ direction stretches by |sin nθ / sin θ| =
   |U_(n−1)(cos θ)| times that, up to n at the poles. With the usual one
   the D = 9 check failed for both powers: 72 and 40 cells of 2³, 104 and
   48 voxels, called empty with something in them. So dr ← n·r^(n−1)·
   max(1, |U_(n−1)|)·dr + 1, the worst direction at the point, which the
   checks pass at κ = 1. Still not a bound (the stretch is read at the
   point, not along the way to the set), so the checks stay. */
function bulb(n, iters){
  const step = (cx, cy, cz, wantDe) => {
    let x = cx, y = cy, z = cz, dr = 1;
    for (let i = 0; i < iters; i++){
      const p2 = x * x + y * y, r2 = p2 + z * z;
      if (r2 > 4) return wantDe ? (Math.sqrt(r2) - 2) / dr : 0;
      const r = Math.sqrt(r2), rho = Math.sqrt(p2), t = r > 0 ? z / r : 1;
      let T0 = 1, T1 = t, U0 = 1, U1 = 2 * t;            // T_k, U_(k−1) for k = 1
      for (let k = 1; k < n; k++){
        const T2 = 2 * t * T1 - T0; T0 = T1; T1 = T2;
        if (k > 1){ const U2 = 2 * t * U1 - U0; U0 = U1; U1 = U2; }
      }
      let pa = 1, pb = 0;
      if (rho > 0){ pa = x / rho; pb = y / rho; }
      let ra = 1, rb = 0, rn = 1, pr = r;
      for (let e = n; e; ){
        if (e & 1){ const q = ra * pa - rb * pb; rb = ra * pb + rb * pa; ra = q; rn *= pr; }
        e >>= 1;
        if (e){ const q = pa * pa - pb * pb; pb = 2 * pa * pb; pa = q; pr *= pr; }
      }
      if (wantDe) dr = n * (r > 0 ? rn / r : 0) * Math.max(1, Math.abs(U1)) * dr + 1;
      const s = (r > 0 ? rho / r : 0) * U1 * rn;          // r^n sin nθ
      x = s * ra + cx; y = s * rb + cy; z = rn * T1 + cz;
    }
    return wantDe ? 0 : 1;
  };
  return { inside: (x, y, z) => step(x, y, z, false), de: (x, y, z) => step(x, y, z, true) };
}

/* ---- the Mandelbox (Lowe) -------------------------------------------------
   Each step folds the box (each axis reflected into [−1, 1]), folds the
   sphere (r < ½: ×4; ½ ≤ r < 1: ×1/r²), then p ← S·p + c, with dr ← |S|·m·dr
   + 1 alongside (m the sphere fold's factor; the box fold is an isometry
   piece by piece). The estimate is r/dr once |p|² passes 10⁴, or after
   `iters` steps.

   Escape time doesn't make the Mandelbox people know. At 20 steps it is
   23% of its box, spread through all of it as dust: at D = 8 not one 16³
   cell is empty, and the picture is a fog. The shape in every picture of
   it is the distance estimator's, so that is the voxel rule here: a voxel
   is solid when the estimate at its centre is at most half a voxel, ε =
   b/R. Then the set depends on D (more of the fine structure shows as the
   voxels shrink), the way the octahedra's levels do, and a cell is empty
   when the estimate at its middle beats ε by its half-diagonal. Not a
   bound either: a neighbour can fold the other way.

   Every operation commutes with Oh, so |G| = 48, but only if r² rounds the
   same for every order of x, y, z: it's summed smallest square first,
   which makes it a symmetric function of the three. x² + y² + z² as
   written isn't (a swap of two axes reorders the sum, and the rounding
   with it), but measured, it changes nothing: built with the plain sum,
   the root's stabilizer is still 48 at D = 7, 8 and 9. So the sort is
   insurance for deeper D, not a fix. */
function sym2(x, y, z){
  let a = x * x, b = y * y, c = z * z, t;
  if (a > b){ t = a; a = b; b = t; }
  if (b > c){ t = b; b = c; c = t; }
  if (a > b){ t = a; a = b; b = t; }
  return (a + b) + c;
}
function mandelbox(S, iters, eps){
  const est = (cx, cy, cz) => {
    let x = cx, y = cy, z = cz, dr = 1, q = sym2(x, y, z);
    for (let i = 0; i < iters && q <= 1e4; i++){
      x = x > 1 ? 2 - x : x < -1 ? -2 - x : x;
      y = y > 1 ? 2 - y : y < -1 ? -2 - y : y;
      z = z > 1 ? 2 - z : z < -1 ? -2 - z : z;
      const r2 = sym2(x, y, z), m = r2 < 0.25 ? 4 : r2 < 1 ? 1 / r2 : 1;
      x = S * m * x + cx; y = S * m * y + cy; z = S * m * z + cz;
      dr = Math.abs(S) * m * dr + 1;
      q = sym2(x, y, z);
    }
    return Math.sqrt(q) / dr;
  };
  return { inside: (x, y, z) => est(x, y, z) <= eps ? 1 : 0, de: (x, y, z) => Math.max(0, est(x, y, z) - eps) };
}

/* ---- the quaternion Julia set ----------------------------------------------
   The math world's: q ← q² + c, c = −1 + 0.2i, the slice where the fourth
   coordinate is 0 (it stays 0), out when |q|² > 16 after any of 12 steps.
   x = a, y = b, z = c. Symmetry: (−q)² = q², so q → −q holds; z → −z
   holds since c has no j part. Those two and their product, a half turn
   about z: |G| = 4. The distance: |d(q²)| ≤ 2|q||dq| (q² isn't a
   holomorphic map, so that's a bound on the stretch at the point, not
   along the way): about (r − 4)/|dq| at the step the orbit leaves. */
function julia(ca, cb, iters){
  const step = (x0, y0, z0, wantDe) => {
    let a = x0, b = y0, c = z0, dq = 1;
    for (let i = 0; i < iters; i++){
      const r = Math.sqrt(a * a + b * b + c * c);
      dq *= 2 * r;
      const na = a * a - b * b - c * c + ca, t = 2 * a;
      b = t * b + cb; c = t * c; a = na;
      const q = a * a + b * b + c * c;
      if (q > 16) return wantDe ? (Math.sqrt(q) - 4) / dq : 0;
    }
    return wantDe ? 0 : 1;
  };
  return { inside: (x, y, z) => step(x, y, z, false), de: (x, y, z) => step(x, y, z, true) };
}

/* ---- the octahedral IFS: a kaleidoscopic fractal with scale 2 ------------
   Six half-size copies of the octahedron |x|+|y|+|z| ≤ 1, one at each
   vertex's midpoint (±½ on an axis), `levels` times over. As a
   kaleidoscopic IFS: fold into x ≥ y ≥ z ≥ 0 (abs, sort), where only the
   +x copy lives, and map that copy onto the whole: p ← 2p − (1, 0, 0).
   Copy +y meets the folded wedge only on its wall x = y, z = 0, so the
   fold picks the right copy, and the arithmetic is on dyadic rationals:
   every step is exact, and the voxels carry all of Oh (|G| = 48).

   This is the IFS end of the spectrum, the control: every copy sits at a
   dyadic offset, so I expect plain hash-consing to find a bounded number
   of nodes a level, the way the radix-2 testbed rows do.

   The distance is a true lower bound. Oh maps the set to itself, so the
   folded point is exactly as far from it; in the wedge the nearest point
   is in copy +x (the reflection of a nearer point across a wall would be
   nearer still), and the copy is the whole set at half size. So at the
   level the point first leaves the octahedron, (|x|+|y|+|z| − 1)/√3,
   halved once a level, is at most the distance. */
function octahedral(levels){
  const step = (x0, y0, z0, wantDe) => {
    let x = x0, y = y0, z = z0, s = 1;
    for (let i = 0; ; i++){
      let a = Math.abs(x), b = Math.abs(y), c = Math.abs(z), t;
      const sum = a + b + c;
      if (sum > 1) return wantDe ? s * (sum - 1) / SQRT3 : 0;
      if (i === levels) return wantDe ? 0 : 1;
      if (a < b){ t = a; a = b; b = t; }
      if (b < c){ t = b; b = c; c = t; }
      if (a < b){ t = a; a = b; b = t; }
      x = 2 * a - 1; y = 2 * b; z = 2 * c; s *= 0.5;
    }
  };
  return { inside: (x, y, z) => step(x, y, z, false), de: (x, y, z) => step(x, y, z, true) };
}

/* ---- the Menger sponge, sampled on a binary grid ---------------------------
   ifsandwhats.md §10.4: a base-3 set can't be exact at depth on a binary
   grid, so it is a sampled source, a voxel in when its centre is. u =
   (x + 1)/2 in [0, 1]; at each of `levels` levels, the base-3 digit of
   each axis; out when two axes have digit 1. Centres are dyadic and ×3
   adds 1.6 bits a level, so with D ≤ 14 and levels ≤ 8 every digit is
   exact.

   box() is exact too: a box of centres that sits in one base-3 cell on
   every axis at every level is all in or all out together; a box that
   spans two cells somewhere is undecided. |G| = 48. */
function menger(levels){
  const box = (lx, ly, lz, hx, hy, hz) => {
    let ax = (lx + 1) / 2, ay = (ly + 1) / 2, az = (lz + 1) / 2, bx = (hx + 1) / 2, by = (hy + 1) / 2, bz = (hz + 1) / 2;
    for (let i = 0; i < levels; i++){
      ax *= 3; ay *= 3; az *= 3; bx *= 3; by *= 3; bz *= 3;
      const dx = Math.floor(ax), dy = Math.floor(ay), dz = Math.floor(az);
      if (dx !== Math.floor(bx) || dy !== Math.floor(by) || dz !== Math.floor(bz)) return -1;
      if ((dx === 1) + (dy === 1) + (dz === 1) >= 2) return 0;
      ax -= dx; ay -= dy; az -= dz; bx -= dx; by -= dy; bz -= dz;
    }
    return 1;
  };
  return { inside: (x, y, z) => box(x, y, z, x, y, z), box };
}

/* ---- the smooth control ----------------------------------------------------
   A ball of radius 0.9: what any smooth surface costs, so a fractal's
   numbers have something to be compared with. Unlike the fractals it has
   an exact box test, all in included: a box of centres is all in when its
   farthest corner is, all out when its nearest point is out. That makes
   its build cost its skin where the escape-time shapes pay their volume,
   which is the contrast the "asked in solid" column shows. Both sums run
   x, y, z in the same order as inside(), so a box of one centre answers
   exactly as inside() does. */
function sphere(r){
  const r2 = r * r;
  const near = (lo, hi) => lo > 0 ? lo : hi < 0 ? hi : 0, far = (lo, hi) => Math.max(-lo, hi);
  return {
    inside: (x, y, z) => x * x + y * y + z * z <= r2 ? 1 : 0,
    box: (lx, ly, lz, hx, hy, hz) => {
      const nx = near(lx, hx), ny = near(ly, hy), nz = near(lz, hz);
      if (nx * nx + ny * ny + nz * nz > r2) return 0;
      const fx = far(lx, hx), fy = far(ly, hy), fz = far(lz, hz);
      return fx * fx + fy * fy + fz * fz <= r2 ? 1 : -1;
    },
  };
}

/* The catalogue. `make(D)` is the shape at depth D: the octahedra stop
   where a copy is 4 voxels across, the sponge where its smallest hole is 2
   or more, the Mandelbox's ε is half a voxel. `deep` is the deepest D the
   sketch builds by default, where a build still takes minutes on 11
   workers (an M2 Max): the escape-time shapes ask every voxel of their
   insides, so each level costs them 8× (fractal-findings.md). */
export const FRACTALS = [
  { name: 'sphere', deep: 13, b: 1, sym: 48, note: 'a ball of radius 0.9: the smooth control', make: () => sphere(0.9) },
  { name: 'octahedral', deep: 12, b: 1, sym: 48, note: 'six half-size octahedra, D − 2 levels: the dyadic IFS control', make: D => octahedral(D - 2) },
  { name: 'menger', deep: 12, b: 1, sym: 48, note: 'the Menger sponge sampled on the binary grid, holes ≥ 2 voxels', make: D => menger(Math.floor((D - 1) * Math.log(2) / Math.log(3))) },
  { name: 'mandelbulb8', deep: 12, b: 1.2, sym: 2, note: 'the power-8 Mandelbulb, ten steps', make: () => bulb(8, 10) },
  { name: 'mandelbulb9', deep: 12, b: 1.2, sym: 16, note: 'the power-9 Mandelbulb, ten steps', make: () => bulb(9, 10) },
  { name: 'mandelbox', deep: 11, b: 6, sym: 48, note: 'the scale-2 Mandelbox, solid where its distance estimate (30 steps) is within half a voxel', make: D => mandelbox(2, 30, 6 / 2 ** D) },
  { name: 'julia', deep: 13, b: 1.8, sym: 4, note: 'the quaternion Julia set, c = −1 + 0.2i, 12 steps', make: () => julia(-1, 0.2, 12) },
];
export const fractalByName = name => {
  const f = FRACTALS.find(s => s.name === name);
  if (!f) throw new Error(`no fractal "${name}"`);
  return f;
};
