/* ---------------- Background: live lattice-Boltzmann flow (D2Q9) ----------------
 * The simulation behind the page, run in a Web Worker so it never competes with
 * scrolling, clicks or animations for the main thread. main.js drives it (see
 * "flow" there): it sends the tuning knobs, the viewport size, the theme colours,
 * clicks, and a tick on every displayed frame; each tick is answered with the
 * coloured grid, which main.js draws and hands to the glass.
 *
 * Fluid flows down from the top inlet to the open bottom, with stationary no-slip
 * side walls. Drifting waves vary the inlet velocity. The shear between faster and
 * slower streams rolls up into eddies as the fluid crosses the screen. Slowly
 * drifting waves fold the streams into broad swirls (see updateForcing).
 * Brightness shows speed. Hue tracks the mixture of blue and purple streams
 * entering side by side along the top inlet. One fused stream-and-collide pass per
 * step on a coarse grid.
 *
 * Without workers (e.g. a page opened from disk) main.js loads this file as a
 * plain script and runs the same code on the main thread.
 */
(function () {
  "use strict";

  function createFluid(config, post) {
    const knob = (name) => config[name]; // knob values from knobs.css, read by main.js
    const STEPS_PER_SEC = knob("--fluid-steps-per-sec");

    // D2Q9 lattice in grid coordinates (y grows downward): rest, E, S, W, N, SE, SW, NW, NE
    const EX = [0, 1, 0, -1, 0, 1, -1, -1, 1];
    const EY = [0, 0, 1, 0, -1, 1, 1, -1, -1];
    const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
    const U0 = knob("--fluid-speed"); // mean inlet speed in lattice units
    const NU = knob("--fluid-viscosity"); // viscosity in lattice units (damps the smallest swirls)
    const INTERFACE_NU = knob("--fluid-interface-viscosity"); // extra viscosity where the two liquids meet
    const SHARP = knob("--fluid-stream-sharpness"); // how sharply the inlet noise is split into streams; softer edges
                     // give thicker shear layers, which roll up into larger eddies
    const omega = 1 / (3 * NU + 0.5);
    const INLET_MIN = knob("--fluid-slowest-stream"); // slowest inlet stream, in units of U0
    // Inlet noise: waves along the inlet edge (m cycles per shorter dimension). Finer octaves
    // are weaker and change faster.
    const INLET = [
      { m: 1, amp: 0.36, rate: 0.004 },
      { m: 2, amp: 0.28, rate: 0.006 },
      { m: 3, amp: 0.2, rate: 0.008 },
      { m: 4, amp: 0.13, rate: 0.011 },
      { m: 6, amp: 0.08, rate: 0.015 },
    ];

    // inX, inY: inlet velocity along the top edge (see updateInlet).
    let NX, NY, N, f, g, ux, uy, img, inX, inY, waves;
    let w = 0, h = 0, cell = 0;
    let colors; // the current theme, sent by the page (see palette in main.js)

    // Colour model, with histogram equalisation:
    //  - Brightness comes from the flow speed. Each cell's speed is replaced by its rank
    //    among all cells (a running, smoothed histogram turned into a cumulative
    //    distribution), so brightness is spread evenly over a fixed range that stops
    //    short of black and white, whatever the flow is doing.
    //  - Hue follows the local blue fraction, with indigo at an even mix.
    const HIST_BINS = 512;
    const HIST_MS = 2000;       // time constant of the running histogram
    const HIST_CLIP = knob("--fluid-contrast"); // contrast limit (see makeEqualiser)
    // A running histogram of non-negative values, read back as a cumulative distribution.
    function makeEqualiser() {
      const hist = new Float32Array(HIST_BINS), cur = new Uint32Array(HIST_BINS), cdf = new Float32Array(HIST_BINS);
      const clipped = new Float32Array(HIST_BINS);
      let max = 0;
      return {
        reset() { max = 0; },
        // Add this frame (blended in with weight alpha) and rebuild the lookup.
        update(vals, n, alpha) {
          let m = 0;
          for (let i = 0; i < n; i += 4) if (vals[i] > m) m = vals[i];
          m = m * 1.05 || 1e-6;
          const first = max === 0;
          max = first ? m : max + (m - max) * alpha; // the range follows slowly
          cur.fill(0);
          const k = HIST_BINS / max, last = HIST_BINS - 1;
          for (let i = 0; i < n; i++) { const b = (vals[i] * k) | 0; cur[b > last ? last : b]++; }
          let tot = 0;
          for (let b = 0; b < HIST_BINS; b++) {
            const v = cur[b] / n;
            hist[b] = first ? v : hist[b] + (v - hist[b]) * alpha;
            tot += hist[b];
          }
          // Contrast limit: no bin may hold more than HIST_CLIP times its even share; the
          // excess is spread over all bins. Without it, a big calm region (many cells
          // with nearly the same speed) gets its tiny differences stretched over a wide
          // band of brightness, which shows as blotches and specks.
          const lim = (HIST_CLIP * tot) / HIST_BINS;
          let excess = 0;
          for (let b = 0; b < HIST_BINS; b++) { const v = hist[b]; clipped[b] = v > lim ? lim : v; if (v > lim) excess += v - lim; }
          const add = excess / HIST_BINS;
          let acc = 0;
          for (let b = 0; b < HIST_BINS; b++) { const v = clipped[b] + add; cdf[b] = (acc + v / 2) / tot; acc += v; }
          return k;
        },
        cdf,
      };
    }
    const eqSpeed = makeEqualiser();

    // The canvas overhangs the screen by this much on every side (see .fluid-bg), so the
    // blur never fades into transparent edges.
    const MARGIN = 32;
    let sidePad, cropX;


    function init(viewW, viewH, target) {
      w = viewW;
      h = viewH + 2 * MARGIN;
      cell = Math.sqrt((w * h) / target);
      NX = Math.max(60, Math.round(w / cell)) + 2; // one ghost column per wall
      NY = Math.max(40, Math.round(h / cell));
      N = NX * NY;
      blue = new Float32Array(N);
      scratch = new Float32Array(N);
      mixSteps = mixTime = 0;
      bandWidth = Math.min(NX, NY) / 4.5;
      // Extend the top inlet bands down the channel before warm-up.
      for (let y = 0; y < NY; y++) {
        for (let x = 0; x < NX; x++) blue[y * NX + x] = inletBlue(x);
      }
      f = new Float32Array(9 * N);
      g = new Float32Array(9 * N);
      ux = new Float32Array(N);
      uy = new Float32Array(N);
      inX = new Float32Array(NX);
      inY = new Float32Array(NX);
      // Only the interior columns span the viewport. Pad the image separately
      // for blur, keeping the half-way wall links exactly at x=0 and x=w.
      const marginCells = MARGIN * (NX - 2) / w;
      sidePad = Math.ceil(marginCells);
      cropX = sidePad + 1 - marginCells;
      img = new ImageData(NX, NY);

      // Each inlet wave has a streamwise and a transverse part with their own phases.
      waves = INLET.map((o) => ({
        ...o,
        // The spatial phases stay fixed until the grid changes.
        sin: Float64Array.from({ length: NX }, (_, i) => Math.sin(o.m * i * 2 * Math.PI / Math.min(NX, NY))),
        cos: Float64Array.from({ length: NX }, (_, i) => Math.cos(o.m * i * 2 * Math.PI / Math.min(NX, NY))),
        pu: Math.random() * 6.28, pv: Math.random() * 6.28,
        wu: 0, wv: 0, // phase speeds (wander at random)
        au: Math.random(), av: Math.random(), // strengths (wander at random)
      }));
      for (let c = 0; c < N; c++) setEq(f, c, 1, 0, U0);
      scrollTail = 0;
      shadeTime = 0;
      FX = fade = scrollField = shadeScratch = null; // rebuilt for the new grid
      warm = 0;
      warmSteps = Math.round((1.3 * Math.SQRT2 * Math.min(NX, NY)) / U0);
    }

    function setEq(arr, c, rho, vx, vy) {
      const u2 = 1.5 * (vx * vx + vy * vy);
      for (let k = 0; k < 9; k++) {
        const eu = EX[k] * vx + EY[k] * vy;
        arr[k * N + c] = W[k] * rho * (1 + 3 * eu + 4.5 * eu * eu - u2);
      }
    }

    // Let the inlet noise drift: phase speeds and strengths follow smooth random walks.
    function updateInlet() {
      for (const o of waves) {
        o.wu += (Math.random() - 0.5) * o.rate * 0.2 - o.wu * 0.01;
        o.wv += (Math.random() - 0.5) * o.rate * 0.2 - o.wv * 0.01;
        o.pu += o.wu + o.rate * 0.3;
        o.pv += o.wv - o.rate * 0.3;
        o.au = Math.max(0.1, Math.min(1, o.au + (Math.random() - 0.5) * o.rate));
        o.av = Math.max(0.1, Math.min(1, o.av + (Math.random() - 0.5) * o.rate));
      }
      // Expand sin(position + phase) so only the changing phases need trig.
      const L = NX;
      inX.fill(0);
      inY.fill(0);
      for (const o of waves) {
        const us = o.amp * o.au * Math.cos(o.pu), uc = o.amp * o.au * Math.sin(o.pu);
        const vs = o.amp * o.av * Math.cos(o.pv), vc = o.amp * o.av * Math.sin(o.pv);
        for (let s = 0; s < L; s++) {
          inX[s] += us * o.sin[s] + uc * o.cos[s];
          inY[s] += vs * o.sin[s] + vc * o.cos[s];
        }
      }
      for (let s = 0; s < L; s++) {
        const du = inX[s], dv = inY[s];
        // tanh sharpens the noise into faster and slower streams with thin shear layers
        // between them; those layers are what roll up into eddies downstream.
        inX[s] = Math.tanh(SHARP * du); // stream pattern in [-1, 1]; scaled below
        inY[s] = U0 * 0.15 * Math.tanh(SHARP * dv); // a slight sideways wobble
      }
      // Taper the inlet to rest at both walls. Normalise the remaining
      // streams so the mean downward speed stays at U0.
      let sum = 0;
      const edge = Math.max(2, 0.05 * NX);
      for (let x = 1; x < NX - 1; x++) {
        const taper = Math.min(1, (Math.min(x, NX - 1 - x) - 0.5) / edge);
        const speed = U0 * Math.max(INLET_MIN, 1 + 0.45 * inX[x]);
        inX[x] = -inY[x] * taper;
        inY[x] = speed * taper;
        sum += inY[x];
      }
      const scale = U0 * (NX - 2) / sum;
      for (let x = 1; x < NX - 1; x++) inY[x] *= scale;
    }

    // Overlapping waves create broad swirls that drift at different speeds.
    // Gentle drag limits how much momentum builds up in any one eddy.
    const SWIRL_FORCE = knob("--fluid-swirl");
    const SWIRL_DRAG = knob("--fluid-swirl-drag");
    // Fade stirring near the top and steer a thin strip toward the inlet.
    const INLET_CLEAR = 0.3;     // fraction of the shorter side over which forcing fades in
    const SPONGE = 0.05;         // inlet strip, fraction of height
    const SPONGE_PULL = 0.05;    // steering rate at the edge, per step (fades across the strip)
    // Viscous coupling to the moving page. A short relaxation time gives the
    // fluid inertia on starts, stops and reversals, including single wheel ticks.
    const SCROLL_FEEDBACK = knob("--fluid-scroll-feedback") > 0;
    const SCROLL_TAU = 0.13; // seconds
    const SCROLL_COUPLING = knob("--fluid-scroll-coupling"); // fraction of page velocity transferred to the flow
    const SCROLL_LIMIT = 0.78 * U0;
    const SCROLL_CARRY = knob("--fluid-scroll-carry"); // extra fraction of page travel carried by the central stream
    const CARRY_TAU = 0.085; // seconds
    // The open outlet does not pin the flow rate, so drag can
    // slowly stall the whole domain. A gentle uniform push along the main flow, set by a
    // proportional-integral controller, keeps the domain's mean speed along it at U0.
    const DRIVE_P = 0.002, DRIVE_I = 0.0004, DRIVE_MAX = 3e-4;
    const FORCE_EVERY = 8;       // steps between noise and steering updates
    const FORCE_MODES = 6;
    let FX = null, FY = null, PW = null, PTX = null, PTY = null, fmodes = null, fTick = 0;
    let fade = null, driveI = 0, sx, cx, sy, cy;
    let scrollField = null, lastScrollY = 0, scrollRest = 0, scrollTail = 0;
    let carrySpeed = 0, shadeScratch = null;

    // The curl of a stream function gives a circulating flow without squeezing
    // the fluid. Both the function and its slope vanish at the edges.
    function makeScrollField() {
      const field = new Float32Array(N);
      const halfWidth = Math.min((NX - 1) / 2, 0.8 * (NY - 1));
      for (let y = 0; y < NY; y++) {
        const envelope = Math.sin(Math.PI * y / (NY - 1)) ** 2;
        for (let x = 0; x < NX; x++) {
          const dx = x - (NX - 1) / 2;
          const taper = Math.max(0, 1 - (dx / halfWidth) ** 2);
          field[y * NX + x] = dx * taper ** 3 * envelope;
        }
      }
      return field;
    }

    // Transport the visible liquids and their shading together. Backtrace
    // through the circulation so a flick can move several cells per frame
    // without pushing the lattice solver beyond its stable velocity range.
    function carryStreams(psi, distance) {
      if (!shadeScratch) shadeScratch = new Float32Array(N);
      scratch.set(blue);
      shadeScratch.set(speedBuf);
      for (let y = 1; y < NY - 1; y++) {
        for (let x = 1; x < NX - 1; x++) {
          const c = y * NX + x;
          const sx = Math.max(1, Math.min(NX - 2, x - distance * (psi[c - NX] - psi[c + NX]) * 0.5));
          const sy = Math.max(0, Math.min(NY - 2, y - distance * (psi[c + 1] - psi[c - 1]) * 0.5));
          const ix = Math.floor(sx), iy = Math.floor(sy);
          const i = iy * NX + ix, tx = sx - ix, ty = sy - iy;
          const a = (1 - tx) * (1 - ty), b = tx * (1 - ty), d = (1 - tx) * ty, e = tx * ty;
          blue[c] = a * scratch[i] + b * scratch[i + 1] + d * scratch[i + NX] + e * scratch[i + NX + 1];
          speedBuf[c] = a * shadeScratch[i] + b * shadeScratch[i + 1] + d * shadeScratch[i + NX] + e * shadeScratch[i + NX + 1];
        }
        blue[y * NX] = blue[y * NX + 1];
        blue[(y + 1) * NX - 1] = blue[(y + 1) * NX - 2];
      }
    }

    function transferScroll(dt) {
      const dy = pageY - lastScrollY;
      lastScrollY = pageY;
      if (!dy && scrollTail <= 0) return;
      const seconds = Math.min(dt, 50) / 1000;
      // Convert screen motion into cells per lattice step. Positive scrollY
      // moves the page up. Bound large jumps from keyboard or anchor navigation.
      const speed = -dy * NY / (h * seconds * STEPS_PER_SEC);
      const target = SCROLL_LIMIT * Math.tanh(SCROLL_COUPLING * speed / SCROLL_LIMIT);
      const psi = scrollField || (scrollField = makeScrollField());
      // Smooth before limiting so an isolated wheel tick retains its travel.
      const maxCarry = 0.45 * NY; // cells per second
      const desired = SCROLL_CARRY * speed * STEPS_PER_SEC;
      const response = 1 - Math.exp(-seconds / CARRY_TAU);
      carrySpeed = Math.max(-maxCarry, Math.min(maxCarry, carrySpeed + (desired - carrySpeed) * response));
      if (Math.abs(carrySpeed * seconds) > 0.01) carryStreams(psi, carrySpeed * seconds);
      // Measure how much of this circulation is already present. Sample every
      // third cell and row, preserving the natural motion before the gesture.
      let momentum = 0, norm = 0;
      for (let y = 1; y < NY - 1; y += 3) {
        const right = (y + 1) * NX - 1;
        for (let c = y * NX + 1; c < right; c += 3) {
          const vx = (psi[c - NX] - psi[c + NX]) * 0.5;
          const vy = (psi[c + 1] - psi[c - 1]) * 0.5;
          momentum += vx * ux[c] + vy * uy[c];
          norm += vx * vx + vy * vy;
        }
      }
      const current = momentum / norm;
      if (scrollTail <= 0) scrollRest = current;
      scrollTail = dy ? 4 * SCROLL_TAU : scrollTail - seconds;
      if (dy) shadeTime = SHADE_RECOVERY;
      const impulse = (target - (current - scrollRest)) * (1 - Math.exp(-seconds / SCROLL_TAU));
      // Apply only the change in momentum. Equal and opposite population
      // increments conserve density and leave the existing currents intact.
      for (let y = 1; y < NY - 1; y++) {
        const right = (y + 1) * NX - 1;
        for (let c = y * NX + 1; c < right; c++) {
          const px = (psi[c - NX] - psi[c + NX]) * impulse / 6;
          const py = (psi[c + 1] - psi[c - 1]) * impulse / 6;
          const p = (px + py) / 4, q = (px - py) / 4;
          f[N + c] += px; f[3 * N + c] -= px;
          f[2 * N + c] += py; f[4 * N + c] -= py;
          f[5 * N + c] += p; f[7 * N + c] -= p;
          f[8 * N + c] += q; f[6 * N + c] -= q;
        }
      }
    }

    // A click on the page (in viewport coordinates) sends a weak ripple through the fluid.
    function poke(clientX, clientY) {
      const x0 = clientX * (NX - 2) / w + 0.5;
      const y0 = (clientY + MARGIN) * NY / h - 0.5;
      const radius = Math.max(2.5, 24 * (NX - 2) / w);
      const reach = 4 * radius;
      // A small pressure bump surrounded by a shallow trough launches a
      // travelling wave. Scaling all nine populations preserves local velocity.
      for (let y = Math.max(1, Math.ceil(y0 - reach)); y <= Math.min(NY - 2, y0 + reach); y++) {
        const dy = (y - y0) / radius;
        for (let x = Math.max(1, Math.ceil(x0 - reach)); x <= Math.min(NX - 2, x0 + reach); x++) {
          const dx = (x - x0) / radius, d = (dx * dx + dy * dy) / 2;
          if (d > 8) continue;
          const scale = 1 + 0.035 * (1 - d) * Math.exp(-d);
          const c = y * NX + x;
          for (let k = 0; k < 9; k++) f[k * N + c] *= scale;
        }
      }
    }

    function updateForcing() {
      if (!FX || FX.length !== N) {
        sx = new Float32Array(NX);
        cx = new Float32Array(NX);
        sy = new Float32Array(NY);
        cy = new Float32Array(NY);
        FX = new Float32Array(N);
        FY = new Float32Array(N);
        PW = new Float32Array(N);
        PTX = new Float32Array(N);
        PTY = new Float32Array(N);
        const size = Math.min(NX, NY);
        fmodes = Array.from({ length: FORCE_MODES }, (_, i) => {
          const k = 2 * Math.PI * (0.65 + 0.22 * i) / size;
          return {
            kx: k, ky: k * (0.8 + 0.4 * Math.random()),
            px: Math.random() * 2 * Math.PI, py: Math.random() * 2 * Math.PI,
            wx: 0.15 + 0.037 * i, wy: (i % 2 ? 1 : -1) * (0.24 - 0.023 * i),
            amp: 1 / (1 + i * 0.45),
          };
        });
        fTick = 0;
        driveI = 0;
      }
      if (fTick++ % FORCE_EVERY) return;
      const dt = FORCE_EVERY / STEPS_PER_SEC;
      // psi = sum a sin(kx x + px) sin(ky y + py);  F = (dpsi/dy, -dpsi/dx)
      FX.fill(0);
      FY.fill(0);
      let norm = 0;
      for (const m of fmodes) {
        m.px -= m.wx * dt;
        m.py -= m.wy * dt;
        for (let x = 0; x < NX; x++) { sx[x] = Math.sin(m.kx * x + m.px); cx[x] = Math.cos(m.kx * x + m.px); }
        for (let y = 0; y < NY; y++) { sy[y] = Math.sin(m.ky * y + m.py); cy[y] = Math.cos(m.ky * y + m.py); }
        const ay = m.amp * m.ky, ax = m.amp * m.kx;
        norm += 0.25 * (ay * ay + ax * ax); // mean square of this mode's force
        for (let y = 0; y < NY; y++) {
          const row = y * NX, fy1 = ay * cy[y], fx1 = -ax * sy[y];
          for (let x = 0; x < NX; x++) { FX[row + x] += fy1 * sx[x]; FY[row + x] += fx1 * cx[x]; }
        }
      }
      // Scale to the target rms force, already divided by omega for the velocity shift,
      // and fade it out toward the inlet.
      if (!fade || fade.length !== N) {
        fade = new Float32Array(N);
        const clear = INLET_CLEAR * Math.min(NX, NY);
        for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
          const t = Math.min(1, y / clear);
          fade[y * NX + x] = t * t * (3 - 2 * t);
        }
      }
      const k = SWIRL_FORCE / Math.sqrt(norm || 1) / omega;
      for (let c = 0; c < N; c++) {
        FX[c] *= k * fade[c];
        FY[c] *= k * fade[c];
        // Relax only the departure from the mean downward current.
        PW[c] = SWIRL_DRAG * fade[c] / omega;
        PTX[c] = 0;
        PTY[c] = PW[c] * U0;
      }
      // Estimate mean downward flow, excluding the stationary wall columns.
      let mu = 0, mn = 0;
      for (let y = 1; y < NY - 1; y += 3) {
        for (let x = 1; x < NX - 1; x++) { mu += uy[y * NX + x]; mn++; }
      }
      const err = U0 - mu / mn;
      driveI = Math.max(-DRIVE_MAX, Math.min(DRIVE_MAX, driveI + DRIVE_I * err));
      const drive = Math.max(-DRIVE_MAX, Math.min(DRIVE_MAX, DRIVE_P * err + driveI)) / omega;
      const sw = Math.max(2, Math.round(SPONGE * NY));
      for (let d = 0; d < sw; d++) {
        const r = 1 - d / sw, weight = (SPONGE_PULL * r * r) / omega;
        for (let x = 1; x < NX - 1; x++) {
          const c = d * NX + x;
          PW[c] += weight;
          PTX[c] += weight * inX[x];
          PTY[c] += weight * inY[x];
        }
      }
      // Steering is a weighted target minus weight times velocity. Fold the
      // targets into the force once per update, avoiding two divisions per cell.
      for (let c = 0; c < N; c++) {
        FX[c] += PTX[c];
        FY[c] += drive + PTY[c];
      }
    }

    // One step: pull each cell's populations from its neighbours (streaming) and relax
    // them toward equilibrium (BGK collision) in the same pass, with the nine lattice
    // directions written out by hand. The edge rows and columns are set afterwards.
    function step() {
      updateInlet();
      updateForcing();
      // Each direction occupies N consecutive cells. Index the planes directly
      // to avoid creating 18 typed-array views on every lattice step.
      const src = f, dst = g, n = N, width = NX;
      const n2 = 2 * n, n3 = 3 * n, n4 = 4 * n, n5 = 5 * n, n6 = 6 * n, n7 = 7 * n, n8 = 8 * n;
      for (let y = 1; y < NY - 1; y++) {
        // Half-way bounce-back: each population pointing into a wall returns
        // to the same fluid cell in the opposite direction, including diagonals.
        // Fill just the ghost entries used by this row's unbranched pull loop.
        const left = y * width, right = left + width - 1;
        src[n + left] = src[n3 + left + 1];
        src[n5 + left - width] = src[n7 + left + 1];
        src[n8 + left + width] = src[n6 + left + 1];
        src[n3 + right] = src[n + right - 1];
        src[n6 + right - width] = src[n8 + right - 1];
        src[n7 + right + width] = src[n5 + right - 1];
        for (let c = y * width + 1; c < right; c++) {
          const f0 = src[c], f1 = src[n + c - 1], f2 = src[n2 + c - width], f3 = src[n3 + c + 1], f4 = src[n4 + c + width];
          const f5 = src[n5 + c - width - 1], f6 = src[n6 + c - width + 1], f7 = src[n7 + c + width + 1], f8 = src[n8 + c + width - 1];
          const rho = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8;
          if (!(rho > 0.7 && rho < 1.4)) {
            // Safety net: a cell that has gone unphysical is reset to calm flow.
            setEq(g, c, 1, 0, U0);
            ux[c] = 0; uy[c] = U0;
            continue;
          }
          const invRho = 1 / rho, ne = f8 - f6, se = f5 - f7;
          let vx = (f1 - f3 + se + ne) * invRho;
          let vy = (f2 - f4 + se - ne) * invRho;
          ux[c] = vx;
          uy[c] = vy;
          // Sample across cell faces so even a sharp blue/purple boundary has
          // friction. Viscosity transfers momentum across shear without adding dye.
          const mix = 0.5 * blue[c] + 0.125 * (blue[c - 1] + blue[c + 1] + blue[c - NX] + blue[c + NX]);
          const nu = NU + INTERFACE_NU * 4 * mix * (1 - mix);
          const tau = 3 * nu + 0.5, om = 1 / tau;
          // Forces were scaled by the pure liquid's collision rate. Compensate
          // for the local rate so the swirls and inlet steering retain their strength.
          const scale = omega * tau, pw = PW[c];
          vx += scale * (FX[c] - pw * vx);
          vy += scale * (FY[c] - pw * vy);

          // Opposite directions share the quadratic equilibrium term. Compute
          // it once per pair and add/subtract the linear momentum contribution.
          const keep = 1 - om, axis = rho * om / 9, diag = axis * 0.25;
          const x3 = 3 * vx, y3 = 3 * vy, p = x3 + y3, q = x3 - y3;
          const xx = 0.5 * x3 * x3, yy = 0.5 * y3 * y3;
          const base = 1 - (xx + yy) / 3;
          const ex = axis * (base + xx), ey = axis * (base + yy);
          const ep = diag * (base + 0.5 * p * p), eq = diag * (base + 0.5 * q * q);
          dst[c] = keep * f0 + 4 * axis * base;
          dst[n + c] = keep * f1 + ex + axis * x3;
          dst[n3 + c] = keep * f3 + ex - axis * x3;
          dst[n2 + c] = keep * f2 + ey + axis * y3;
          dst[n4 + c] = keep * f4 + ey - axis * y3;
          dst[n5 + c] = keep * f5 + ep + diag * p;
          dst[n7 + c] = keep * f7 + ep - diag * p;
          dst[n8 + c] = keep * f8 + eq + diag * q;
          dst[n6 + c] = keep * f6 + eq - diag * q;
        }
      }
      // The top supplies both liquids. Only the bottom is open.
      for (let x = 1; x < NX - 1; x++) {
        setEq(g, x, 1, inX[x], inY[x]);
        ux[x] = inX[x]; uy[x] = inY[x];
        const r = N - NX + x;
        for (let k = 0; k < 9; k++) g[k * N + r] = g[k * N + r - NX];
        ux[r] = ux[r - NX]; uy[r] = uy[r - NX];
      }
      const tmp = f; f = g; g = tmp;
      if (++mixSteps === MIX_INTERVAL) {
        mixSteps = 0;
        mixTime += MIX_INTERVAL / STEPS_PER_SEC;
        // Match the top inlet in both passes.
        for (let x = 0; x < NX; x++) blue[x] = scratch[x] = inletBlue(x);
        transport(blue, scratch, ux, 1);
        transport(scratch, blue, uy, NX);
        if (shadeTime > 0) {
          // Carry pre-scroll shading with the dye. The scroll impulse changes
          // velocity immediately, but shouldn't turn into a flash of light.
          for (let x = 0; x < NX; x++) speedBuf[x] = scratch[x] = Math.hypot(ux[x], uy[x]);
          transport(speedBuf, scratch, ux, 1);
          transport(scratch, speedBuf, uy, NX);
          if (scrollTail <= 0) {
            // Recover on the simulation clock so refresh rate and theme
            // redraws cannot change the pace of the transition.
            const dt = MIX_INTERVAL / STEPS_PER_SEC;
            // Progressively replace the remaining carried shade using a
            // smoothstep curve, with zero slope at both ends.
            const remaining = shadeTime / SHADE_RECOVERY;
            shadeTime = Math.max(0, shadeTime - dt);
            const next = shadeTime / SHADE_RECOVERY;
            const blend = 1 - (next * next * (3 - 2 * next)) /
              (remaining * remaining * (3 - 2 * remaining));
            for (let c = 0; c < N; c++) {
              const speed = Math.sqrt(ux[c] * ux[c] + uy[c] * uy[c]);
              speedBuf[c] += (speed - speedBuf[c]) * blend;
            }
          }
        }
      }
    }

    // The liquids share a velocity field. Store only the blue fraction since
    // the purple fraction is its complement. Advance in x and y separately.
    const MIX_INTERVAL = 3;
    const DIFFUSIVITY = knob("--fluid-mixing"); // cells² per lattice step
    let blue, scratch, mixSteps, mixTime, bandWidth;
    // Distance along the top inlet.
    // The seams meander slowly while each band supplies a pure liquid.
    function inletBlue(s) {
      const u = s / bandWidth;
      const drift = 0.32 * Math.sin(0.55 * mixTime + 1.3 * u) + 0.18 * Math.sin(0.83 * mixTime - u);
      return Math.floor(u + drift) & 1;
    }
    function transport(src, dst, velocity, stride) {
      for (let y = 1; y < NY - 1; y++) {
        const right = (y + 1) * NX - 1;
        for (let c = y * NX + 1; c < right; c++) {
          const a = src[c - stride], b = src[c], d = src[c + stride];
          const v = Math.max(-1, Math.min(1, velocity[c] * MIX_INTERVAL));
          const curvature = a - 2 * b + d;
          // Second-order advection avoids smearing the interface at each step.
          // Bound the result by the local concentrations to prevent ringing.
          const advected = b + 0.5 * v * (a - d + v * curvature);
          const mixed = advected + DIFFUSIVITY * MIX_INTERVAL * curvature;
          dst[c] = Math.max(Math.min(a, b, d), Math.min(Math.max(a, b, d), mixed));
        }
        // Zero normal gradient prevents diffusion through either wall.
        dst[y * NX] = dst[y * NX + 1];
        dst[right] = dst[right - 1];
      }
      dst.copyWithin(N - NX, N - 2 * NX, N - NX);
    }

    const SHADE_RECOVERY = 2; // seconds after the scroll current settles
    let speedBuf = null, lastEqT = 0, shadeTime = 0;
    function render(tick = false) {
      const d = img.data;
      if (!speedBuf || speedBuf.length !== N) {
        speedBuf = new Float32Array(N);
        eqSpeed.reset();
      }
      if (!shadeTime) {
        for (let c = 0; c < N; c++) {
          const vx = ux[c], vy = uy[c];
          speedBuf[c] = Math.sqrt(vx * vx + vy * vy) || 0;
        }
      }
      const now = performance.now();
      const alpha = lastEqT ? 1 - Math.exp(-Math.min(500, now - lastEqT) / HIST_MS) : 1;
      lastEqT = now;
      const kS = eqSpeed.update(speedBuf, N, alpha);
      const cdfS = eqSpeed.cdf, last = HIST_BINS - 1;
      const { low, ramp, tintK, depth } = colors;
      const [lr, lg, lb] = low, [nr, ng, nb] = ramp[0], [mr, mg, mb] = ramp[1], [pr, pg, pb] = ramp[2];
      for (let c = 0; c < N; c++) {
        const t = cdfS[Math.min(last, (speedBuf[c] * kS) | 0)];
        const mix = 2 * blue[c] - 1;
        const k = Math.abs(mix);
        let hr = mr + ((mix < 0 ? nr : pr) - mr) * k;
        let hg = mg + ((mix < 0 ? ng : pg) - mg) * k;
        let hb = mb + ((mix < 0 ? nb : pb) - mb) * k;
        const lift = tintK * t;
        hr += (255 - hr) * lift; hg += (255 - hg) * lift; hb += (255 - hb) * lift;
        const m = t * depth, o = c * 4;
        d[o] = lr + (hr - lr) * m;
        d[o + 1] = lg + (hg - lg) * m;
        d[o + 2] = lb + (hb - lb) * m;
        d[o + 3] = 255;
      }
      // A copy goes to the page (transferred, so the next frame needs its own buffer).
      const pixels = new Uint8ClampedArray(d);
      post({ type: "frame", gen, tick, cv, pixels, NX, NY, w, h, margin: MARGIN, sidePad, cropX, cell, low }, [pixels.buffer]);
    }

    // ---------- Driven by the page ----------
    let gen = 0;       // grid generation: frames of an older grid are ignored by the page
    let cv = 0;        // colour version: lets the page wait for the first frame in new colours
    let pageY = 0;     // page scroll position, for the optional scroll feedback
    let warmSteps = 0, warm = 0, warmTimer = 0, ready = false;

    // Let the inflow fill the whole screen before the first frame, in chunks so that
    // newer messages (a resize, say) are not held up.
    function warmUp(id) {
      if (id !== gen) return;
      const t0 = performance.now();
      while (warm < warmSteps && performance.now() - t0 < 12) { step(); warm++; }
      if (warm < warmSteps) {
        warmTimer = setTimeout(warmUp, 0, id);
        return;
      }
      ready = true;
      render();
    }

    return function handle(msg) {
      switch (msg.type) {
        case "init": // a new viewport: rebuild the grid and develop the flow again
          clearTimeout(warmTimer);
          gen = msg.gen;
          ready = false;
          colors = msg.colors;
          cv = msg.cv;
          init(msg.w, msg.h, msg.target);
          warmUp(gen);
          break;
        case "colors": // theme switch: redraw at once, even while paused
          colors = msg.colors;
          cv = msg.cv;
          if (ready) render();
          break;
        case "start": // the page resumes after a pause
          lastScrollY = msg.scrollY;
          carrySpeed = 0;
          scrollTail = 0;
          break;
        case "tick": // advance by msg.steps and send a frame
          if (!ready || msg.gen !== gen) break;
          pageY = msg.scrollY;
          if (SCROLL_FEEDBACK && msg.dt > 0) transferScroll(msg.dt);
          for (let i = 0; i < msg.steps; i++) step();
          render(true);
          break;
        case "poke":
          if (ready) poke(msg.x, msg.y);
          break;
      }
    };
  }

  if (typeof document === "undefined") {
    // In a worker: the first message carries the knobs, every later one is a command.
    let handle = null;
    self.onmessage = (e) => {
      if (!handle) handle = createFluid(e.data.config, (msg, transfer) => self.postMessage(msg, transfer));
      else handle(e.data);
    };
  } else {
    window.createFluid = createFluid;
  }
})();
