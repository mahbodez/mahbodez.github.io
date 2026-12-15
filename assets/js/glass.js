// Sample the fluid directly. A hover repaint can never enter a lens's input.
(() => {
  "use strict";
  const flow = document.getElementById("flow");
  const visible = new Set();
  const surfaces = new WeakMap();
  let frame, pending = 0;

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
    const ctx = canvas.getContext("2d", { alpha: false });
    const output = ctx.createImageData(w, h);
    const map = new Float32Array(w * h * 2);
    // Signed quarter-pixel offsets keep the widest bevel within Int8 range.
    const fringe = new Int8Array(map.length);
    const dispersion = 0.29;
    const rim = Math.min(28, height * 0.34, radius);
    const displacement = Math.min(3.4 * rim, 0.8 * Math.min(width, height));
    for (let y = 0; y < h; y++) {
      const py = (y + 0.5) * height / h;
      for (let x = 0; x < w; x++) {
        const px = (x + 0.5) * width / w;
        const dx = px - Math.max(radius, Math.min(width - radius, px));
        const dy = py - Math.max(radius, Math.min(height - radius, py));
        const r = Math.sqrt(dx * dx + dy * dy);
        const t = Math.max(0, Math.min(1, (radius - r) / rim));
        // A steep bevel with smooth transitions at the lip and flat face.
        const bevel = (1 - t) * (1 - t) * (1 + 2 * t);
        const bend = r ? displacement * bevel / r : 0;
        const i = y * w + x;
        map[2 * i] = px - dx * bend;
        map[2 * i + 1] = py - dy * bend;
        if (t < 1) {
          // Red bends slightly less than blue, including at the unlit sides.
          fringe[2 * i] = Math.round(dx * bend * dispersion * 4);
          fringe[2 * i + 1] = Math.round(dy * bend * dispersion * 4);
        }
        output.data[i * 4 + 3] = 255;
      }
    }
    const reflection = makeReflection(node, width);
    const surface = { width, height, canvas, ctx, map, fringe, output, reflection };
    surfaces.set(node, surface);
    return surface;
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
    // Bilinear sampling keeps sub-cell scrolling smooth. Clamp the source
    // coordinates when a card is partially outside the viewport.
    for (let i = 0; i < map.length; i += 2) {
      const x = (rect.left + map[i]) * kx + 0.5;
      const y = (rect.top + margin + map[i + 1]) * ky - 0.5;
      const dx = fringe[i] * kx / 4, dy = fringe[i + 1] * ky / 4;
      for (let channel = 0; channel < 3; channel++) {
        const sx = Math.max(0, Math.min(img.width - 2, x + (1 - channel) * dx));
        const sy = Math.max(0, Math.min(img.height - 2, y + (1 - channel) * dy));
        const ix = sx | 0, iy = sy | 0, tx = sx - ix, ty = sy - iy;
        const p = iy * stride + ix * 4 + channel, q = p + stride;
        const top = src[p] + tx * (src[p + 4] - src[p]);
        const bottom = src[q] + tx * (src[q + 4] - src[q]);
        dst[i * 2 + channel] = top + ty * (bottom - top);
      }
    }
    ctx.putImageData(output, 0, 0);
    reflect(surface.reflection, rect, kx, ky);
  }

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
})();
