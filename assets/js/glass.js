// Sample the fluid directly. A hover repaint can never enter a lens's input.
(() => {
  "use strict";
  const flow = document.getElementById("flow");
  const visible = new Set();
  const surfaces = new WeakMap();
  let frame, pending = 0;

  // Tuning knobs come from assets/css/knobs.css (see the comments there).
  const knobs = getComputedStyle(document.documentElement);
  const knob = name => {
    const value = parseFloat(knobs.getPropertyValue(name));
    if (!Number.isFinite(value)) console.warn(`knobs.css: ${name} is missing or not a number`);
    return value;
  };
  // Red bends this much less than green, blue this much more.
  const DISPERSION = knob("--lens-dispersion");
  // Over the page, sharp text and edges would split into wide rainbows at the full
  // dispersion that suits the soft fluid, so the backdrop lens uses less.
  const BACKDROP_DISPERSION = knob("--lens-dispersion-page");
  // Light frosting, modelled on how a finely roughened surface scatters light: a
  // share passes straight through (a sharp core) and the rest spreads into a soft
  // Gaussian halo, so shapes stay recognisable but text and edges soften. The halo
  // width is in CSS px. Both lobes are bent by the lens together, as in real glass.
  const FROST_CLEAR = knob("--frost-clear"), FROST_BLUR = knob("--frost-blur"), FROST_SHARP = knob("--frost-sharp");
  // Thin glass: a narrow bevel (at most RIM px wide, and at most RIM_SHARE of the
  // pane's height) that shifts the view through it by at most BEND times its width.
  const RIM = knob("--lens-bevel"), RIM_SHARE = knob("--lens-bevel-share"), BEND = knob("--lens-bend");

  // The shape of every lens: a flat face and a steep, rounded bevel near the rim.
  // at(px, py, out) writes the offset from a point on the glass to the point seen
  // through it, and returns how steep the bevel is there (0 on the flat face, 1 at
  // the lip).
  function bevelLens(width, height, radius) {
    const rim = Math.min(RIM, height * RIM_SHARE, radius);
    const displacement = Math.min(BEND * rim, 0.5 * Math.min(width, height));
    const at = (px, py, out) => {
      const dx = px - Math.max(radius, Math.min(width - radius, px));
      const dy = py - Math.max(radius, Math.min(height - radius, py));
      const r = Math.sqrt(dx * dx + dy * dy);
      const t = Math.max(0, Math.min(1, (radius - r) / rim));
      // A steep bevel with smooth transitions at the lip and flat face.
      const bevel = (1 - t) * (1 - t) * (1 + 2 * t);
      const bend = r ? displacement * bevel / r : 0;
      out[0] = -dx * bend;
      out[1] = -dy * bend;
      return bevel; // 0 on the flat face
    };
    return { displacement, at };
  }

  // Two rows of reflected light, stretched and clipped to the curved rims by CSS.
  function makeReflection(node, width) {
    let canvas = surfaces.get(node)?.reflection?.canvas;
    if (!canvas) {
      const strip = document.createElement("span");
      strip.className = "glass-reflection";
      strip.setAttribute("aria-hidden", "true");
      canvas = document.createElement("canvas");
      strip.append(canvas);
      node.prepend(strip);
    }
    canvas.width = Math.ceil(width / 8);
    canvas.height = 2;
    const ctx = canvas.getContext("2d");
    return { canvas, ctx, pixels: ctx.createImageData(canvas.width, 2) };
  }

  function reflect({ ctx, pixels }, rect, kx, ky) {
    const { img, margin } = frame;
    const src = img.data, dst = pixels.data;
    const light = document.documentElement.dataset.theme === "light";
    for (let row = 0; row < 2; row++) {
      const y = row ? rect.bottom + 32 : rect.top - 32;
      const sy = Math.max(0, Math.min(img.height - 1, (y + margin) * ky - 0.5));
      const iy = Math.min(img.height - 2, Math.floor(sy)), ty = sy - iy;
      for (let i = 0; i < pixels.width; i++) {
        // The bevel reflects a wider field than the flat face.
        const x = rect.left + ((i + 0.5) / pixels.width) * (rect.width + 96) - 48;
        const sx = Math.max(0, Math.min(img.width - 2, x * kx + 0.5));
        const ix = Math.floor(sx), tx = sx - ix;
        const p = (iy * img.width + ix) * 4, q = p + img.width * 4;
        const o = (row * pixels.width + i) * 4;
        let energy = 0;
        for (let c = 0; c < 3; c++) {
          const a = src[p + c] + tx * (src[p + 4 + c] - src[p + c]);
          const b = src[q + c] + tx * (src[q + 4 + c] - src[q + c]);
          const value = a + ty * (b - a);
          energy += value;
          dst[o + c] = 255 - (255 - value) * (light ? 0.14 : 0.28);
        }
        // Normalize the two palettes so bright areas catch the strongest glint.
        const brightness = Math.max(0, Math.min(1, (energy - (light ? 390 : 100)) / (light ? 210 : 400)));
        const glint = light ? 36 + 162 * brightness * brightness : 58 + 150 * brightness * brightness;
        dst[o + 3] = row ? 0.72 * glint : glint;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }

  // Cache the sample coordinates for the rounded bevel. A low-resolution
  // surface is enough because the fluid itself is a much coarser grid.
  function makeSurface(node, width, height, radius) {
    const canvas = surfaces.get(node)?.canvas || document.createElement("canvas");
    if (!canvas.parentNode) {
      canvas.className = "glass-layer";
      canvas.setAttribute("aria-hidden", "true");
      node.prepend(canvas);
      node.classList.add("has-glass");
    }
    const scale = Math.min(height < 90 ? 0.5 : 0.25, 1000 / Math.max(width, height));
    const w = canvas.width = Math.ceil(width * scale);
    const h = canvas.height = Math.ceil(height * scale);
    // Not opaque: the lens is laid over the pane colour (the canvas's own CSS
    // background) at the strength --lens-mix sets, see paint.
    const ctx = canvas.getContext("2d");
    const output = ctx.createImageData(w, h);
    const map = new Float32Array(w * h * 2);
    // Signed quarter-pixel offsets keep the widest bevel within Int8 range.
    const fringe = new Int8Array(map.length);
    const { at } = bevelLens(width, height, radius);
    const o = [0, 0];
    for (let y = 0; y < h; y++) {
      const py = (y + 0.5) * height / h;
      for (let x = 0; x < w; x++) {
        const px = (x + 0.5) * width / w;
        const onBevel = at(px, py, o);
        const i = y * w + x;
        map[2 * i] = px + o[0];
        map[2 * i + 1] = py + o[1];
        if (onBevel) {
          // Red bends slightly less than blue, including at the unlit sides.
          fringe[2 * i] = Math.round(-o[0] * DISPERSION * 4);
          fringe[2 * i + 1] = Math.round(-o[1] * DISPERSION * 4);
        }
        output.data[i * 4 + 3] = 255;
      }
    }
    const reflection = makeReflection(node, width);
    const surface = { width, height, canvas, ctx, map, fringe, output, reflection };
    surfaces.set(node, surface);
    return surface;
  }

  // "rgba(r, g, b, a)" (or rgb) from a custom property, cached by its text.
  const tints = new Map();
  function parseTint(text) {
    let tint = tints.get(text);
    if (!tint) {
      const n = (text.match(/[\d.]+/g) || []).map(Number);
      tint = n.length >= 3 ? [n[0], n[1], n[2], n.length > 3 ? n[3] : 1] : [0, 0, 0, 0];
      tints.set(text, tint);
    }
    return tint;
  }

  function paint(node) {
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight) return;
    let surface = surfaces.get(node);
    // Hover transforms can change the painted bounds but never the map size.
    const width = node.offsetWidth, height = node.offsetHeight;
    if (!surface || surface.width !== width || surface.height !== height) {
      const radius = Math.min(width / 2, height / 2, parseFloat(getComputedStyle(node).borderTopLeftRadius));
      if (!radius) return;
      surface = makeSurface(node, width, height, radius);
    }
    const { img, w, h, margin } = frame;
    const { map, fringe, output, ctx } = surface;
    const src = img.data, dst = output.data, stride = img.width * 4;
    const kx = (img.width - 2) / w, ky = img.height / h;
    // A backdrop lens already refracts the fluid along with the page; only the
    // rim reflections are still drawn here.
    if (node.classList.contains("has-lens")) return reflect(surface.reflection, rect, kx, ky);
    // The lens strength comes from CSS (--lens-mix, per element and theme). It is
    // baked into the canvas's alpha so pane colour and lens are one layer, with one
    // anti-aliased edge: two stacked layers would each blend their own edge and let
    // the pane colour show through as a dark fringe. Read once per theme, not per frame.
    if (surface.theme !== theme) {
      const style = getComputedStyle(surface.canvas);
      const mix = parseFloat(style.getPropertyValue("--lens-mix"));
      const alpha = Math.round(255 * (Number.isFinite(mix) ? Math.max(0, Math.min(1, mix)) : 0.8));
      for (let p = 3; p < dst.length; p += 4) dst[p] = alpha;
      // A faint colour cast through the glass (--glass-tint, e.g. a touch of blue),
      // mixed in as out = sample * keep + add.
      const [tr, tg, tb, ta] = parseTint(style.getPropertyValue("--glass-tint"));
      surface.tint = [1 - ta, tr * ta, tg * ta, tb * ta];
      surface.theme = theme;
    }
    const [keep, addR, addG, addB] = surface.tint;
    // Only rows on screen are painted (tall lists are often mostly off screen); the
    // rest keep their last content until they scroll into view.
    const cols = surface.canvas.width, rows = surface.canvas.height, rowsPerPx = rows / height;
    const y0 = Math.max(0, Math.floor(-rect.top * rowsPerPx) - 1);
    const y1 = Math.min(rows, Math.ceil((innerHeight - rect.top) * rowsPerPx) + 1);
    if (y1 <= y0) return;
    // Bilinear sampling keeps sub-cell scrolling smooth. Clamp the source
    // coordinates when a card is partially outside the viewport.
    const maxX = img.width - 2, maxY = img.height - 2;
    const ox = rect.left * kx + 0.5, oy = (rect.top + margin) * ky - 0.5;
    const fx = kx / 4, fy = ky / 4;
    for (let i = y0 * cols, end = y1 * cols; i < end; i++) {
      const m = 2 * i, o = 4 * i;
      const x = ox + map[m] * kx, y = oy + map[m + 1] * ky;
      const dx = fringe[m] * fx, dy = fringe[m + 1] * fy;
      if (dx === 0 && dy === 0) {
        // The flat face (most of the pane): all three channels share one sample.
        const sx = x < 0 ? 0 : x > maxX ? maxX : x, sy = y < 0 ? 0 : y > maxY ? maxY : y;
        const ix = sx | 0, iy = sy | 0, tx = sx - ix, ty = sy - iy;
        const p = iy * stride + ix * 4, q = p + stride;
        let a = src[p] + tx * (src[p + 4] - src[p]), b = src[q] + tx * (src[q + 4] - src[q]);
        dst[o] = (a + ty * (b - a)) * keep + addR;
        a = src[p + 1] + tx * (src[p + 5] - src[p + 1]); b = src[q + 1] + tx * (src[q + 5] - src[q + 1]);
        dst[o + 1] = (a + ty * (b - a)) * keep + addG;
        a = src[p + 2] + tx * (src[p + 6] - src[p + 2]); b = src[q + 2] + tx * (src[q + 6] - src[q + 2]);
        dst[o + 2] = (a + ty * (b - a)) * keep + addB;
        continue;
      }
      // On the bevel, red bends less than green and blue more: one sample each.
      for (let channel = 0; channel < 3; channel++) {
        let sx = x + (1 - channel) * dx, sy = y + (1 - channel) * dy;
        sx = sx < 0 ? 0 : sx > maxX ? maxX : sx;
        sy = sy < 0 ? 0 : sy > maxY ? maxY : sy;
        const ix = sx | 0, iy = sy | 0, tx = sx - ix, ty = sy - iy;
        const p = iy * stride + ix * 4 + channel, q = p + stride;
        const top = src[p] + tx * (src[p + 4] - src[p]);
        const bottom = src[q] + tx * (src[q + 4] - src[q]);
        dst[o + channel] = (top + ty * (bottom - top)) * keep + (channel ? channel === 1 ? addG : addB : addR);
      }
    }
    // Upload only the rows that changed.
    ctx.putImageData(output, 0, 0, 0, y0, cols, y1 - y0);
    reflect(surface.reflection, rect, kx, ky);
  }
  // Per-theme lens settings are re-read after a theme switch.
  let theme = document.documentElement.dataset.theme;
  new MutationObserver(() => {
    theme = document.documentElement.dataset.theme;
    schedule();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  function draw() {
    pending = 0;
    if (frame && !document.hidden) visible.forEach(paint);
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(draw);
  }
  flow.addEventListener("fluidframe", event => {
    frame = event.detail;
    if (pending) cancelAnimationFrame(pending);
    draw();
  });
  // Keep the lens aligned even when reduced motion freezes the fluid.
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && target.isConnected) visible.add(target);
      else visible.delete(target);
    }
    schedule();
  });
  document.querySelectorAll(".nav__inner, .btn, .social a, .stat, .tile, .hl, .fp, .pg ul, .datasets ul, .timeline, .skill, .contact__card, .xcard, #pubLinks .pill-link, .filters, .search")
    .forEach(node => observer.observe(node));
  const publications = document.getElementById("publist");
  function watchLists() {
    publications.querySelectorAll(".pubyear__list").forEach(node => observer.observe(node));
  }
  watchLists();
  new MutationObserver(records => {
    for (const record of records) for (const block of record.removedNodes) {
      const list = block.querySelector?.(".pubyear__list");
      if (list) { observer.unobserve(list); visible.delete(list); }
    }
    watchLists();
  }).observe(publications, { childList: true });

  /* ---------- Backdrop lens: glass that floats over the page itself ----------
   * The nav (and its dropdown on small screens) passes over text and cards, not
   * only the fluid. There the browser refracts the live backdrop: an SVG filter
   * displaces it with the same bevel map as the fluid lenses above, once per colour
   * channel so red bends less than blue, and the result is used as backdrop-filter.
   * Only Chromium applies SVG filters to backdrops; other browsers keep the frosted
   * fallback from the stylesheet.
   */
  const SVG_NS = "http://www.w3.org/2000/svg";
  const chromium = !!navigator.userAgentData?.brands?.some(b => b.brand === "Chromium");
  if (!chromium) return;
  const defs = document.createElementNS(SVG_NS, "defs");
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  svg.append(defs);
  document.body.append(svg);
  let lensId = 0;
  const lenses = new Map(); // node -> its current <filter>

  function dropLens(node) {
    lenses.get(node)?.remove();
    lenses.delete(node);
    node.classList.remove("has-lens");
    node.style.removeProperty("--lens");
  }
  function backdropLens(node) {
    const width = node.offsetWidth, height = node.offsetHeight;
    const radius = Math.min(width / 2, height / 2, parseFloat(getComputedStyle(node).borderTopLeftRadius));
    if (!width || !height || !radius) return dropLens(node);
    // The displacement map: red and green carry the x and y offsets (128 = none);
    // blue is unused.
    const { displacement, at } = bevelLens(width, height, radius);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(width, height), d = image.data, o = [0, 0];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        at(x + 0.5, y + 0.5, o);
        const i = (y * width + x) * 4;
        d[i] = 127.5 + 127.5 * o[0] / displacement;
        d[i + 1] = 127.5 + 127.5 * o[1] / displacement;
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    // feDisplacementMap moves by scale * (value / 255 - 0.5), so a scale of twice
    // the largest offset reproduces the map exactly.
    // The backdrop is frosted (core + halo), then bent. The core is softened slightly
    // (FROST_SHARP), because the displacement picks the nearest pixel and would leave bent
    // text jagged.
    const scale = 2 * displacement;
    const lo = 1 - BACKDROP_DISPERSION, hi = 1 + BACKDROP_DISPERSION;
    const channel = (name, k, matrix) => `
      <feDisplacementMap in="soft" in2="map" scale="${(scale * k).toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="d${name}"/>
      <feColorMatrix in="d${name}" type="matrix" values="${matrix} 0 0 0 1 0" result="${name}"/>`;
    const id = `glass-lens-${++lensId}`;
    const filter = document.createElementNS(SVG_NS, "filter");
    filter.id = id;
    for (const [k, v] of Object.entries({
      x: 0, y: 0, width, height,
      filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse",
      "color-interpolation-filters": "sRGB",
    })) filter.setAttribute(k, v);
    filter.innerHTML = `
      <feImage href="${canvas.toDataURL()}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" result="map"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${FROST_SHARP}" edgeMode="duplicate" result="core"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${FROST_BLUR}" edgeMode="duplicate" result="halo"/>
      <feComposite in="core" in2="halo" operator="arithmetic" k2="${FROST_CLEAR}" k3="${1 - FROST_CLEAR}" result="soft"/>
      ${channel("r", lo, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0 ")}
      ${channel("g", 1, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0 ")}
      ${channel("b", hi, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0 ")}
      <feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/>
      <feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1"/>`;
    defs.append(filter);
    // Switch to the new filter before dropping the old one, so the glass never flickers.
    node.style.setProperty("--lens", `url(#${id})`);
    node.classList.add("has-lens");
    lenses.get(node)?.remove();
    lenses.set(node, filter);
  }

  // The map depends only on the glass's size, so rebuild it when that changes. The
  // nav links are a floating panel only on small screens.
  const nav = document.querySelector(".nav__inner");
  const dropdown = document.querySelector(".nav__links");
  const sizes = new WeakMap();
  const resized = new ResizeObserver(entries => {
    for (const { target } of entries) {
      if (target === dropdown && getComputedStyle(dropdown).position !== "absolute") {
        sizes.delete(target);
        dropLens(target);
        continue;
      }
      const key = `${target.offsetWidth}x${target.offsetHeight}`;
      if (sizes.get(target) === key) continue;
      sizes.set(target, key);
      backdropLens(target);
    }
  });
  if (nav) resized.observe(nav);
  if (dropdown) resized.observe(dropdown);
})();
