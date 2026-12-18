(function () {
  "use strict";

  const D = window.PORTFOLIO;
  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, attrs = {}, html = "") => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      n.setAttribute(k, v === true ? "" : v);
    }
    if (html) n.innerHTML = html;
    return n;
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ext = { target: "_blank", rel: "noopener" };

  /* ---------------- Tuning knobs ----------------
   * Every adjustable number (glass, motion, fluid) lives in assets/css/knobs.css as a
   * CSS variable, with a comment on what it does. The computed style is live, so
   * per-theme knobs read after a theme change give the new theme's values.
   */
  const knobs = getComputedStyle(document.documentElement);
  const knobText = (name) => knobs.getPropertyValue(name).trim();
  const knob = (name) => {
    const value = parseFloat(knobText(name));
    if (!Number.isFinite(value)) console.warn(`knobs.css: ${name} is missing or not a number`);
    return value;
  };
  // A colour knob (#rgb, #rrggbb or rgb()) as [r, g, b].
  const knobRGB = (name) => {
    const text = knobText(name);
    if (text[0] === "#") {
      const hex = text.length === 4 ? [...text.slice(1)].map((c) => c + c).join("") : text.slice(1, 7);
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    }
    return (text.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
  };
  const SPRING = knobText("--spring");

  /* ---------------- Sliding selection thumb ----------------
   * One highlight per group of items (the publication filters, the nav links) that
   * glides to whichever item is selected instead of jumping. On the way it stretches
   * like a drop of liquid: the leading edge runs ahead and the trailing edge catches
   * up. It follows the selection by watching the items' class and aria-pressed, so
   * the code that selects an item needs no changes, and it re-measures when anything
   * in the group changes size. The group must be positioned (see .has-thumb in CSS).
   */
  const GLIDE_MS = knob("--glide-ms");        // how long a glide takes to settle
  const GLIDE_LEAD = knob("--glide-stretch"); // how much stiffer the leading edge's spring is (1 = no stretch)
  function slidingThumb(group, itemSelector, isSelected) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const thumb = el("span", { class: "seg-thumb", "aria-hidden": "true" });
    group.append(thumb);
    group.classList.add("has-thumb");
    let current = null, anim = null;
    const boxOf = (n) => ({ x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight });
    const frame = (b, extra) => ({ transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px`, ...extra });
    const place = (b) => Object.assign(thumb.style, frame(b));
    function update(resized) {
      const target = [...group.querySelectorAll(itemSelector)].find(isSelected);
      if (!target || !target.offsetWidth) {
        thumb.classList.remove("is-on");
        current = null;
        return;
      }
      if (target === current && !resized) return;
      const to = boxOf(target);
      // Appearing, resizing or reduced motion: no glide (appearing fades in via CSS).
      if (!current || resized || reduce) {
        anim?.cancel();
        place(to);
        current = target;
        thumb.classList.add("is-on");
        return;
      }
      current = target;
      // Start from where the thumb is now, even mid-glide.
      const g = group.getBoundingClientRect(), t = thumb.getBoundingClientRect();
      const from = { x: t.left - g.left - group.clientLeft, y: t.top - g.top - group.clientTop, w: t.width, h: t.height };
      anim?.cancel();
      place(to);
      // Each edge rides its own critically damped spring, 1 - (1 + wt)e^(-wt): it
      // starts from rest, never overshoots, and its speed changes smoothly throughout.
      // The leading edge's spring is stiffer, so the thumb stretches toward the new
      // item and the trailing edge catches up; no velocity jumps, so no hitch.
      const forward = to.x + to.w / 2 >= from.x + from.w / 2;
      const settle = 9.23 / GLIDE_MS;           // slow spring is within 0.1% at the end
      const fast = settle * GLIDE_LEAD, slow = settle;
      const spring = (w, t) => 1 - (1 + w * t) * Math.exp(-w * t);
      const frames = [];
      for (let i = 0, n = Math.ceil(GLIDE_MS / (1000 / 60)); i <= n; i++) {
        const t = (i / n) * GLIDE_MS;
        const kl = spring(forward ? slow : fast, t), kr = spring(forward ? fast : slow, t);
        const km = spring((fast + slow) / 2, t);
        const l = from.x + (to.x - from.x) * kl;
        const r = from.x + from.w + (to.x + to.w - from.x - from.w) * kr;
        frames.push(frame({ x: l, y: from.y + (to.y - from.y) * km, w: r - l, h: from.h + (to.h - from.h) * km }, { offset: i / n }));
      }
      // The glide is drawn on the main thread, so give it the frame budget: the
      // background fluid (and the glass that samples it) pauses until it lands.
      flow.hold(true);
      let held = true;
      const release = () => { if (held) { held = false; flow.hold(false); } };
      anim = thumb.animate(frames, { duration: GLIDE_MS, easing: "linear" });
      anim.finished.then(release, release);
    }
    new MutationObserver((records) => {
      if (records.some((r) => r.target !== thumb)) update(false);
    }).observe(group, { subtree: true, attributes: true, attributeFilter: ["class", "aria-pressed"] });
    const sizes = new ResizeObserver(() => update(true));
    sizes.observe(group);
    group.querySelectorAll(itemSelector).forEach((n) => sizes.observe(n));
    return thumb;
  }

  /* ---------------- Icons ---------------- */
  const ICON = {
    linkedin: '<svg viewBox="0 0 24 24"><path class="fill" d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11H3v-11Zm6.5 0h3.8v1.6h.06c.53-1 1.84-2.05 3.78-2.05 4.04 0 4.79 2.6 4.79 6v5.45h-4v-4.83c0-1.15-.02-2.63-1.6-2.63-1.6 0-1.85 1.25-1.85 2.55v4.91h-4v-11Z"/></svg>',
    github: '<svg viewBox="0 0 24 24"><path class="fill" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.3 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>',
    orcid: '<svg viewBox="0 0 24 24"><path class="fill" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM8.4 17.2H7V8.1h1.4v9.1Zm-.7-10.3a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Zm3 10.3V8.1h3.3c3.2 0 4.6 2.3 4.6 4.55 0 2.45-1.9 4.55-4.6 4.55h-3.3Zm1.4-1.25h1.8c2.6 0 3.2-1.97 3.2-3.3 0-2.17-1.38-3.3-3.27-3.3H12.1v6.6Z"/></svg>',
    pubmed: '<svg viewBox="0 0 24 24"><path d="M4 4.5h11l5 5v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-14a1 1 0 0 1 1-1Z"/><path d="M14.5 4.5v5h5M7 13h10M7 16.5h7"/></svg>',
    scholar: '<svg viewBox="0 0 24 24"><path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>',
    ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  };

  /* ---------------- Data: generated (auto-updated) + curated ---------------- */
  // window.GENERATED comes from assets/js/generated.js, refreshed by a scheduled GitHub Action.
  const G = window.GENERATED || { publications: [], repos: [], pypi: [], datasets: [] };
  const repoKey = (url) => (url || "").replace(/\/+$/, "").split("/").pop().toLowerCase();
  const OV = D.publicationOverrides || {};

  const pubs = (G.publications.length ? G.publications : D.publications || [])
    .map((p) => ({ ...p, ...(OV[(p.doi || "").toLowerCase()] || {}) }))
    .filter((p) => !p.hide);
  const isFirst = (p) => (p.me ? p.me === 1 : /^Issaiy M\b/.test(p.authors));
  const isSole = (p) => isFirst(p) && !p.authors.includes(",");
  const isNew = (p) => p.date && Date.now() - new Date(p.date).getTime() < 120 * 864e5;
  const pubHref = (p) => (p.doi ? `https://doi.org/${p.doi}` : `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`);

  const repos = new Map(G.repos.map((r) => [r.name.toLowerCase(), r]));
  const pypi = new Map();
  G.pypi.forEach((p) => {
    pypi.set(p.name.toLowerCase(), p);
    if (p.repo) pypi.set(repoKey(p.repo), p);
  });

  const counts = {
    pubs: pubs.length,
    first: pubs.filter(isFirst).length,
    repos: G.repos.length || D.featuredProjects.length + D.projects.length + 1,
    pypi: G.pypi.length || [...D.featuredProjects, ...D.projects].filter((p) => p.extra && p.extra.label === "PyPI").length,
  };

  const fmtMonth = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en", { month: "short", year: "numeric" });
  function repoMeta(url) {
    const r = repos.get(repoKey(url));
    if (!r) return "";
    const bits = [];
    if (r.stars) bits.push(`<span title="GitHub stars">★ ${r.stars}</span>`);
    if (r.release) bits.push(`<a href="${r.release.url}" target="_blank" rel="noopener" title="Latest release">${esc(r.release.tag)}</a>`);
    if (r.pushedAt) bits.push(`<span title="Last push">Updated ${fmtMonth(r.pushedAt)}</span>`);
    return `<div class="repo-meta">${bits.join("")}</div>`;
  }
  // Curated link labels pick up live versions, e.g. "PyPI" -> "PyPI v0.2.5".
  function liveLabel(link, repoUrl) {
    if (!link) return "";
    if (link.label === "PyPI") {
      const pk = pypi.get(repoKey(repoUrl)) || pypi.get(repoKey(link.url));
      return pk ? `PyPI v${pk.version}` : "PyPI";
    }
    return link.label;
  }

  /* ---------------- Profile & hero ---------------- */
  const P = D.profile;
  if (P.photo) $("#portrait").append(el("img", { src: P.photo, alt: `Portrait of ${P.name}` }));

  const socials = [
    ["LinkedIn", P.links.linkedin, ICON.linkedin],
    ["GitHub", P.links.github, ICON.github],
    ["ORCID", P.links.orcid, ICON.orcid],
    ["PubMed", P.links.pubmed, ICON.pubmed],
    ["Email", `mailto:${P.email}`, ICON.mail],
  ];
  const social = $("#social");
  for (const [label, href, icon] of socials) {
    const li = el("li");
    const a = el("a", { href, ...(href.startsWith("mailto") ? {} : ext) }, `${icon}<span>${label}</span>`);
    li.append(a);
    social.append(li);
  }
  $("#emailBtn").href = `mailto:${P.email}`;
  $("#linkedinBtn").href = P.links.linkedin;
  $("#year").textContent = new Date().getFullYear();
  if (G.updatedAt) {
    $("#synced").textContent = `Content synced from ${(G.sources || []).join(", ")} · last change ${new Date(G.updatedAt + "T00:00:00").toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}`;
  }

  /* ---------------- Interests ---------------- */
  const interests = $("#interests");
  D.interests.forEach((t) => interests.append(el("li", {}, esc(t))));
  const hobbies = $("#hobbies");
  if (hobbies) (D.hobbies || []).forEach((t) => hobbies.append(el("li", {}, esc(t))));

  /* ---------------- Year chart (single series, direct labels, hover) ---------------- */
  (function yearChart() {
    const byYear = {};
    pubs.forEach((p) => (byYear[p.year] = (byYear[p.year] || 0) + 1));
    const years = Object.keys(byYear).map(Number).sort();
    const max = Math.max(...Object.values(byYear));
    const W = 360, H = 150, padB = 22, padT = 18, gap = 14;
    const bw = (W - gap * (years.length - 1)) / years.length;
    const r = 4;
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart of publications per year">`;
    years.forEach((y, i) => {
      const v = byYear[y];
      const h = ((H - padB - padT) * v) / max;
      const x = i * (bw + gap);
      const yTop = H - padB - h;
      // Bar with 4px rounded top, square baseline.
      const path = `M${x},${H - padB} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + bw - r} Q${x + bw},${yTop} ${x + bw},${yTop + r} V${H - padB} Z`;
      svg += `<g data-tip="${y}: ${v} publication${v > 1 ? "s" : ""}">
        <rect class="hit" x="${x - gap / 2}" y="0" width="${bw + gap}" height="${H}"></rect>
        <path class="bar" d="${path}"></path>
        <text class="val" x="${x + bw / 2}" y="${yTop - 6}" text-anchor="middle">${v}</text>
        <text class="lbl" x="${x + bw / 2}" y="${H - 5}" text-anchor="middle">${y}</text>
      </g>`;
    });
    svg += `<line class="axis" x1="0" x2="${W}" y1="${H - padB + 0.5}" y2="${H - padB + 0.5}"></line></svg>`;
    // Screen-reader table view of the same data.
    const table = `<table class="sr-only"><caption>Publications per year</caption><tr><th>Year</th><th>Publications</th></tr>${years
      .map((y) => `<tr><td>${y}</td><td>${byYear[y]}</td></tr>`)
      .join("")}</table>`;
    const fig = $("#yearChart");
    fig.innerHTML = svg + table + `<figcaption>${pubs.length} articles, ${years[0]}–${years[years.length - 1]}</figcaption>`;

    const tip = $("#tooltip");
    fig.querySelectorAll("g[data-tip]").forEach((g) => {
      g.addEventListener("mousemove", (e) => {
        tip.textContent = g.dataset.tip;
        tip.hidden = false;
        tip.style.left = e.clientX + "px";
        tip.style.top = e.clientY + "px";
      });
      g.addEventListener("mouseleave", () => (tip.hidden = true));
    });
  })();

  /* ---------------- Highlights ---------------- */
  const hlWrap = $("#highlights");
  D.highlights.forEach((h) => {
    const card = el("article", { class: "hl reveal" });
    card.innerHTML = `
      <span class="hl__glow" aria-hidden="true"></span>
      <div class="hl__top"><span class="tag">${esc(h.tag)}</span><span class="hl__venue">${esc(h.venue)}</span></div>
      <h3>${esc(h.title)}</h3>
      <p>${esc(h.text)}</p>
      <div class="hl__links">
        <a href="https://doi.org/${h.doi}" target="_blank" rel="noopener">Read paper ↗</a>
        ${h.code ? `<a href="${h.code}" target="_blank" rel="noopener">Code ↗</a>` : ""}
      </div>`;
    const glow = $(".hl__glow", card);
    function positionGlow(e) {
      const r = glow.getBoundingClientRect();
      glow.style.setProperty("--mx", (e.clientX - r.left) + "px");
      glow.style.setProperty("--my", (e.clientY - r.top) + "px");
    }
    card.addEventListener("pointerenter", positionGlow);
    card.addEventListener("pointermove", positionGlow);
    hlWrap.append(card);
  });

  /* ---------------- Publications ---------------- */
  $("#pubLinks").innerHTML = [
    ["ORCID", P.links.orcid, ICON.orcid],
    ["PubMed", P.links.pubmed, ICON.pubmed],
    ["Google Scholar", P.links.scholar, ICON.scholar],
  ]
    .map(([l, h, i]) => `<a class="pill-link" href="${h}" target="_blank" rel="noopener">${i}${l}</a>`)
    .join("");

  const FILTERS = [
    { id: "all", label: "All", test: () => true },
    { id: "first", label: "First author", test: isFirst },
    { id: "ai", label: "AI & ML", test: (p) => p.tags.includes("ai") },
    { id: "imaging", label: "Imaging", test: (p) => p.tags.includes("imaging") },
    { id: "review", label: "Systematic reviews", test: (p) => p.tags.includes("review") },
    { id: "case", label: "Case reports", test: (p) => p.tags.includes("case") },
  ];
  let activeFilter = "all";
  let query = "";

  const filterWrap = $("#pubFilters");
  FILTERS.forEach((f) => {
    const n = pubs.filter(f.test).length;
    const b = el("button", { class: "filter", type: "button", "aria-pressed": f.id === activeFilter ? "true" : "false", "data-id": f.id }, `${esc(f.label)}<span class="n">${n}</span>`);
    b.addEventListener("click", () => {
      if (activeFilter === f.id) return;
      activeFilter = f.id;
      filterWrap.querySelectorAll(".filter").forEach((x) => x.setAttribute("aria-pressed", x.dataset.id === f.id ? "true" : "false"));
      switchPubs();
    });
    filterWrap.append(b);
  });
  slidingThumb(filterWrap, ".filter", (b) => b.getAttribute("aria-pressed") === "true");

  // A filter change: the new years and papers cascade in, and the list's height
  // glides to its new size so the page below does not jump.
  // Timed around the thumb's glide: the list is rebuilt at once, in the click, so
  // that work lands before the glide's first frame (which starts from rest). The
  // cascade only animates opacity and transform, which the compositor runs off the
  // main thread. The height change, which lays out the page below, waits until the
  // thumb has nearly landed.
  let pubSwitch = 0;
  function switchPubs() {
    const wrap = $("#publist");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return renderPubs();
    const id = ++pubSwitch;
    wrap.getAnimations().forEach((a) => a.cancel());
    const from = wrap.offsetHeight;
    renderPubs();
    const to = wrap.offsetHeight;
    if (Math.abs(to - from) > 1) {
      wrap.classList.add("is-resizing");
      wrap.animate([{ height: `${from}px` }, { height: `${to}px` }],
        { duration: 420, delay: GLIDE_MS * 0.45, easing: SPRING, fill: "backwards" })
        .finished.then(() => id === pubSwitch && wrap.classList.remove("is-resizing"), () => {});
    } else wrap.classList.remove("is-resizing");
    let row = 0;
    const fadeIn = knob("--list-in-ms"), stagger = knob("--list-stagger-ms");
    [...wrap.children].forEach((block, i) => {
      const delay = 40 + Math.min(i, 5) * stagger;
      block.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }],
        { duration: fadeIn, delay, easing: SPRING, fill: "backwards" });
      block.querySelectorAll(".pub").forEach((li) => {
        li.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
          { duration: fadeIn * 0.875, delay: delay + 60 + Math.min(row++, 10) * stagger / 2, easing: SPRING, fill: "backwards" });
      });
    });
  }
  $("#pubSearch").addEventListener("input", (e) => {
    query = e.target.value.trim().toLowerCase();
    renderPubs();
  });

  function renderPubs() {
    const f = FILTERS.find((x) => x.id === activeFilter);
    const list = pubs.filter((p) => f.test(p) && (!query || `${p.title} ${p.journal} ${p.authors} ${p.year}`.toLowerCase().includes(query)));
    const wrap = $("#publist");
    wrap.innerHTML = "";
    $("#pubCount").textContent = `Showing ${list.length} of ${pubs.length} publications`;
    if (!list.length) {
      wrap.append(el("p", { class: "empty" }, "No publications match that search."));
      return;
    }
    const years = [...new Set(list.map((p) => p.year))].sort((a, b) => b - a);
    for (const y of years) {
      const block = el("div", { class: "pubyear" });
      block.append(el("div", { class: "pubyear__y" }, String(y)));
      const ul = el("ul", { class: "pubyear__list" });
      list
        .filter((p) => p.year === y)
        .forEach((p) => {
          const authors = esc(p.authors).replace(/(Issaiy [A-Z]+)/, "<b>$1</b>");
          const badges = [
            isNew(p) ? `<span class="badge badge--new">New</span>` : "",
            isFirst(p) ? `<span class="badge badge--warm">${isSole(p) ? "Sole author" : "First author"}</span>` : "",
            p.pmc ? `<span class="badge">Open access</span>` : "",
          ].join("");
          const links = [
            p.doi ? `<a href="https://doi.org/${p.doi}" target="_blank" rel="noopener">DOI</a>` : "",
            p.pmid ? `<a href="https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/" target="_blank" rel="noopener">PubMed</a>` : "",
            p.pmc ? `<a href="https://pmc.ncbi.nlm.nih.gov/articles/${p.pmc}/" target="_blank" rel="noopener">Full text</a>` : "",
            p.code ? `<a href="${p.code}" target="_blank" rel="noopener">Code</a>` : "",
          ].join("");
          const li = el("li", { class: "pub" });
          li.innerHTML = `
            <a class="pub__title" href="${pubHref(p)}" target="_blank" rel="noopener">${esc(p.title)}</a>
            <div class="pub__authors">${authors}</div>
            <div class="pub__meta">
              <span class="pub__journal">${esc(p.journal)}</span>
              <span class="pub__badges">${badges}</span>
              <span class="pub__links">${links}</span>
            </div>`;
          ul.append(li);
        });
      block.append(ul);
      wrap.append(block);
    }
  }
  renderPubs();

  /* ---------------- Projects ---------------- */
  const LANG = { Python: "#3572A5", TypeScript: "#3178c6", "Jupyter Notebook": "#DA5B0B" };
  const langColor = (l) => LANG[l.split(" · ")[0]] || "#8b949e";

  const featured = $("#featured");
  D.featuredProjects.forEach((p) => {
    const card = el("article", { class: "fp reveal" });
    const links = [
      `<a class="pill-link" href="${p.repo}" target="_blank" rel="noopener">${ICON.github}Source</a>`,
      p.extra ? `<a class="pill-link" href="${p.extra.url}" target="_blank" rel="noopener">${ICON.ext}${esc(liveLabel(p.extra, p.repo))}</a>` : "",
      p.also ? `<a class="pill-link" href="${p.also.url}" target="_blank" rel="noopener">${ICON.ext}${esc(p.also.label)}</a>` : "",
    ].join("");
    card.innerHTML = `
      <a class="fp__media ${p.imageFit === "contain" ? "fp__media--contain" : ""}" href="${p.repo}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">
        <img src="${p.image}" alt="" loading="lazy" decoding="async" />
      </a>
      <div class="fp__body">
        <div class="fp__head"><h3>${esc(p.name)}</h3><span class="lang" style="--lang:${langColor(p.lang)}">${esc(p.lang)}</span></div>
        <p>${esc(p.blurb)}</p>
        <div class="fp__tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
        ${repoMeta(p.repo)}
        <div class="fp__links">${links}</div>
      </div>`;
    featured.append(card);
  });

  const groups = {};
  D.projects.forEach((p) => (groups[p.group] = groups[p.group] || []).push(p));
  // Any public repo not described in data.js still shows up, using its GitHub description.
  const curated = new Set(
    [...D.featuredProjects.flatMap((p) => [p.repo, p.also && p.also.url]), ...D.projects.map((p) => p.repo)].filter(Boolean).map(repoKey)
  );
  G.repos
    .filter((r) => !curated.has(r.name.toLowerCase()))
    .forEach((r) => {
      const pk = pypi.get(r.name.toLowerCase());
      (groups["Additional repositories"] = groups["Additional repositories"] || []).push({
        name: r.name,
        repo: r.url,
        lang: r.language || "Other",
        blurb: r.description || "Recently published; see the repository for details.",
        extra: pk ? { label: "PyPI", url: pk.url } : r.homepage ? { label: "Website", url: r.homepage } : undefined,
      });
    });
  const pgWrap = $("#projectGroups");
  Object.entries(groups).forEach(([g, items]) => {
    const col = el("div", { class: "pg reveal" });
    col.append(el("h3", { class: "mini-title" }, esc(g)));
    const ul = el("ul");
    items.forEach((p) => {
      const li = el("li");
      li.innerHTML = `
        <div class="pc">
          <div class="pc__head">
            <a class="pc__name" href="${p.repo}" target="_blank" rel="noopener">${esc(p.name)} ↗</a>
            <span class="lang" style="--lang:${langColor(p.lang)}">${esc(p.lang === "Jupyter Notebook" ? "Jupyter" : p.lang)}</span>
          </div>
          <p>${esc(p.blurb)}</p>
          ${repoMeta(p.repo)}
          ${p.extra ? `<a class="pc__extra" href="${p.extra.url}" target="_blank" rel="noopener">${esc(liveLabel(p.extra, p.repo))} ↗</a>` : ""}
        </div>`;
      ul.append(li);
    });
    col.append(ul);
    pgWrap.append(col);
  });

  const ds = $("#datasets");
  const datasets = G.datasets.length
    ? G.datasets.map((d) => ({ title: d.title, url: d.url, where: `Zenodo · ${d.type === "Other" ? "Data" : d.type} · ${(d.date || "").slice(0, 4)}` }))
    : D.datasets;
  datasets.forEach((d) => {
    const li = el("li");
    li.innerHTML = `<a href="${d.url}" target="_blank" rel="noopener"><span class="ds__t">${esc(d.title)} ↗</span><span class="ds__w">${esc(d.where)}</span></a>`;
    ds.append(li);
  });

  /* ---------------- Experience & skills ---------------- */
  const tl = $("#timeline");
  const KIND_LABEL = { work: "Work", edu: "Education", honor: "Honour" };
  D.experience.forEach((x) => {
    const now = x.end === "Present";
    const li = el("li", { class: `tl reveal tl--${x.kind}${now ? " tl--now" : ""}` });
    const org = x.url ? `<a href="${x.url}" target="_blank" rel="noopener">${esc(x.org)}</a>` : esc(x.org);
    li.innerHTML = `
      <span class="tl__dot" aria-hidden="true"></span>
      <div class="tl__when"><span>${esc(x.start)}${x.end ? ` – ${esc(x.end)}` : ""}</span><span class="tl__kind">${KIND_LABEL[x.kind] || "Work"}</span></div>
      <h3>${esc(x.role)}</h3>
      <div class="tl__org">${org}</div>
      <div class="tl__place">${esc(x.place)}</div>
      ${x.points.length ? `<ul>${x.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}`;
    tl.append(li);
  });

  const sk = $("#skills");
  D.skills.forEach((s) => {
    const card = el("div", { class: "skill reveal" });
    card.innerHTML = `<h3>${esc(s.group)}</h3><ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
    sk.append(card);
  });

  // Peer review, talks, languages and certificates.
  const A = D.activities;
  const ex = $("#extras");
  if (A && ex) {
    const card = (title, body, cls = "") => {
      const c = el("section", { class: `xcard reveal ${cls}` });
      c.innerHTML = `<h3>${esc(title)}</h3>${body}`;
      ex.append(c);
    };
    const rows = (items) => `<ul class="xrows">${items.map(([a, b]) => `<li><span>${a}</span><span class="xrows__v">${b}</span></li>`).join("")}</ul>`;
    if (A.reviews?.length) {
      const total = A.reviews.reduce((s, r) => s + r.count, 0);
      card("Peer review", `<p class="xcard__sub">${total} manuscripts reviewed</p>` + rows(A.reviews.map((r) => [esc(r.journal), `×${r.count}`])));
    }
    if (A.talks?.length) {
      card("Talks", `<ul class="xtalks">${A.talks.map((t) => `<li><span class="xtalks__t">${esc(t.title)}</span><span class="xtalks__m">${esc(t.venue)} · ${esc(t.date)}</span><span class="xtalks__m">${esc(t.note)}</span></li>`).join("")}</ul>`);
    }
    if (A.languages?.length) card("Languages", rows(A.languages.map((l) => [esc(l.name), esc(l.level)])));
    if (A.certificates?.length) {
      card("Certificates", `<ul class="xcerts">${A.certificates.map((c) => `<li>${esc(c.name)}<span>${esc(c.issuer)}</span></li>`).join("")}</ul>`, "xcard--wide");
    }
  }

  /* ---------------- Stats counters ---------------- */
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const statEls = document.querySelectorAll("[data-count]");
  const runCounters = () => {
    statEls.forEach((n) => {
      const target = counts[n.dataset.count];
      if (reduceMotion) return void (n.textContent = target);
      const t0 = performance.now(), dur = 1100;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        n.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };
  const statsIO = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      runCounters();
      statsIO.disconnect();
    }
  });
  statsIO.observe($(".stats"));

  /* ---------------- Reveal on scroll ---------------- */
  const revealIO = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add("is-in"), revealIO.unobserve(e.target))),
    { rootMargin: "0px 0px -8% 0px" }
  );
  document.querySelectorAll(".reveal").forEach((n) => revealIO.observe(n));

  /* ---------------- Nav: scrolled state, active link, mobile menu ---------------- */
  const nav = $("#nav");
  const onScroll = () => {
    nav.classList.toggle("is-scrolled", scrollY > 24);
    if (scrollY < innerHeight * 0.5) document.querySelectorAll(".nav__links a.is-active").forEach((a) => a.classList.remove("is-active"));
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const links = [...document.querySelectorAll(".nav__links a")];
  slidingThumb($(".nav__links"), "a", (a) => a.classList.contains("is-active"));
  const sectionIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${e.target.id}`));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  links.forEach((a) => {
    const s = document.querySelector(a.getAttribute("href"));
    if (s) sectionIO.observe(s);
  });

  const menuBtn = $("#menuToggle");
  const menu = $(".nav__links");
  menuBtn.addEventListener("click", () => {
    const open = menu.classList.toggle("is-open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  links.forEach((a) => a.addEventListener("click", () => {
    menu.classList.remove("is-open");
    menuBtn.setAttribute("aria-expanded", "false");
  }));

  /* ---------------- Theme toggle ---------------- */
  /* ---------------- Theme switch: a rippling wave from the toggle ----------------
   * The new theme is revealed by an irregular, living blob that grows out of the
   * toggle button: a View Transition whose new snapshot is clipped by an animated
   * polygon. Its edge is a sum of a few random harmonics that drift as it grows, so
   * every switch looks a little different. A glowing, iridescent rim rides the edge:
   * it is drawn on a canvas that exists only in the new state and has its own
   * view-transition-name, so it shows live above both snapshots. Without View
   * Transitions, or with reduced motion, the theme switches instantly.
   *
   * Kept cheap for phones: the fluid is frozen while the wave plays, the rim is
   * drawn at a modest resolution with stacked strokes (no canvas shadow blur), and
   * the clip is keyframed at 30 FPS (the browser interpolates in between).
   */
  const themeBtn = $("#themeToggle");
  const coarsePointer = matchMedia("(pointer: coarse)").matches;
  function applyTheme(next) {
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    return flow.retheme(); // resolves when the fluid has been redrawn in the new colours
  }
  // The front moves at a fixed speed in CSS pixels, so the wave looks the same on a
  // phone and on a wide monitor; a larger screen only takes longer to fill.
  const WAVE_SPEED = knob("--wave-speed");     // px per ms once under way
  const WAVE_BURST = knob("--wave-pop");       // extra px covered in the first instants (a quick pop)
  const WAVE_BURST_MS = knob("--wave-pop-ms"); // time constant of that pop
  const waveRadius = (ms) => WAVE_SPEED * ms + WAVE_BURST * (1 - Math.exp(-ms / WAVE_BURST_MS));
  function makeWave(cx, cy) {
    const N = coarsePointer ? 96 : 128, TAU = Math.PI * 2, STEP = 1000 / 30;
    const lobes = [[3, 0.1], [5, 0.065], [8, 0.04], [13, 0.022]].map(([k, a]) => ({
      k,
      a: a * (0.7 + Math.random() * 0.6),
      p: Math.random() * TAU,
      w: (Math.random() < 0.5 ? -1 : 1) * (0.003 + Math.random() * 0.004), // drift, rad per ms
    }));
    const cos = new Float32Array(N), sin = new Float32Array(N);
    for (let j = 0; j < N; j++) { cos[j] = Math.cos((j / N) * TAU); sin[j] = Math.sin((j / N) * TAU); }
    const pts = new Float32Array(2 * N); // reused: x0, y0, x1, y1, ...
    // The edge at time ms, as N points around the button.
    const shape = (ms) => {
      const r0 = waveRadius(ms);
      const wob = Math.min(1, ms / 160); // ripples grow in as the wave leaves the button
      for (let j = 0; j < N; j++) {
        const th = (j / N) * TAU;
        let m = 1;
        for (const l of lobes) m += l.a * wob * Math.sin(l.k * th + l.p + l.w * ms);
        pts[2 * j] = cx + r0 * m * cos[j];
        pts[2 * j + 1] = cy + r0 * m * sin[j];
      }
      return pts;
    };
    // Run until even the deepest trough of the edge is past the farthest corner.
    const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    const need = far / (1 - lobes.reduce((s, l) => s + l.a, 0)) + 2;
    let total = 0;
    while (waveRadius(total) < need) total += STEP;
    const frames = [];
    for (let ms = 0; ; ms = Math.min(total, ms + STEP)) {
      const p = shape(ms);
      let poly = "";
      for (let j = 0; j < N; j++) poly += (j ? "," : "") + p[2 * j].toFixed(1) + "px " + p[2 * j + 1].toFixed(1) + "px";
      frames.push({ clipPath: `polygon(${poly})`, offset: total ? ms / total : 1 });
      if (ms >= total) break;
    }
    return { cx, cy, N, shape, frames, duration: total };
  }

  // Rim colours of the target theme (--wave-* in knobs.css, read once the new theme
  // is applied): an iridescent sweep plus a bright core line. On a dark target it is
  // added as light; on a light one it is painted normally so it stays visible.
  const rimLook = (theme) => ({
    stops: knobText("--wave-rim").split(/,(?![^(]*\))/).map((c) => c.trim()), // commas outside rgb()
    core: knobText("--wave-core"),
    glow: knobText("--wave-glow"),
    blend: theme === "dark" ? "lighter" : "source-over",
  });
  // The rim is soft light, so it needs far fewer pixels than the page.
  const RIM_DPR = coarsePointer ? 1 : Math.min(devicePixelRatio || 1, 1.5);
  function drawRim(ctx, wave, ms, look) {
    const { width, height } = ctx.canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const dpr = width / innerWidth;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pts = wave.shape(ms);
    const path = new Path2D();
    path.moveTo(pts[0], pts[1]);
    for (let j = 1; j < wave.N; j++) path.lineTo(pts[2 * j], pts[2 * j + 1]);
    path.closePath();
    const grad = ctx.createConicGradient(ms * 0.004, wave.cx, wave.cy); // colours slide along the rim
    look.stops.forEach((c, i) => grad.addColorStop(i / (look.stops.length - 1), c));
    const fadeIn = Math.min(1, ms / 90);
    ctx.globalCompositeOperation = look.blend;
    ctx.lineJoin = "round";
    // A soft sheen just inside the front, trailing into the new theme.
    ctx.save();
    ctx.clip(path);
    ctx.strokeStyle = grad;
    for (const [w, a] of [[72, 0.07], [32, 0.12], [12, 0.2]]) {
      ctx.globalAlpha = a * fadeIn;
      ctx.lineWidth = w;
      ctx.stroke(path);
    }
    ctx.restore();
    // The glow around the edge: a few wide, faint strokes stand in for a blur.
    ctx.strokeStyle = look.glow;
    for (const [w, a] of [[20, 0.14], [10, 0.28]]) {
      ctx.globalAlpha = a * fadeIn;
      ctx.lineWidth = w;
      ctx.stroke(path);
    }
    // The bright edge itself.
    ctx.globalAlpha = fadeIn;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = grad;
    ctx.stroke(path);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = look.core;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  let activeWave = null; // the latest transition; a quick second tap supersedes it
  themeBtn.addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    if (!document.startViewTransition || reduceMotion) return applyTheme(next);
    const b = themeBtn.getBoundingClientRect();
    const wave = makeWave(b.left + b.width / 2, b.top + b.height / 2);
    const rim = el("canvas", { class: "wave-rim", "aria-hidden": "true" });
    rim.width = Math.round(innerWidth * RIM_DPR);
    rim.height = Math.round(innerHeight * RIM_DPR);
    const ctx = rim.getContext("2d");
    flow.hold(true);
    // Everything that changes the page happens inside the update, in one style pass;
    // the rim exists only in the new state. The new state is captured once the fluid
    // (drawn by a worker) has its first frame in the new colours, a few ms later.
    const vt = document.startViewTransition(() => {
      root.classList.add("theme-wave");
      document.body.append(rim);
      return applyTheme(next);
    });
    activeWave = vt;
    vt.ready.then(() => {
      const anim = root.animate(wave.frames, { duration: wave.duration, easing: "linear", pseudoElement: "::view-transition-new(root)" });
      const look = rimLook(next);
      const tick = () => {
        if (!rim.isConnected) return;
        drawRim(ctx, wave, Math.min(wave.duration, anim.currentTime ?? 0), look);
        if (anim.playState === "running") requestAnimationFrame(tick);
      };
      tick();
    }).catch(() => {});
    vt.finished.finally(() => {
      rim.remove();
      flow.hold(false); // every wave releases its own hold
      if (activeWave !== vt) return;
      activeWave = null;
      root.classList.remove("theme-wave");
    });
  });

  /* ---------------- Background: live lattice-Boltzmann flow ----------------
   * The simulation itself runs in a Web Worker (fluid.js), so it never takes frame
   * time from scrolling, clicks or animations. This side sizes the canvas, sends the
   * worker a tick on each displayed frame (30 FPS budget), draws the coloured grid it
   * sends back, and hands each frame to the glass (the "fluidframe" event).
   * The grid is drawn, blurred by about one cell, into a small canvas at a third of
   * the screen resolution, and the browser stretches that to full size; the blur
   * hides the blocky look of the low resolution. Pauses while the tab is hidden;
   * shows a still frame with reduced motion or data-saver on, and uses a coarser
   * grid on low-end devices.
   */
  const flow = (function () {
    const canvas = $("#flow");
    const ctx = canvas.getContext("2d");
    const field = document.createElement("canvas");
    const fctx = field.getContext("2d");
    // The canvas overhangs the screen by this much on every side (see .fluid-bg), so
    // the blur never fades into transparent edges. Must match MARGIN in fluid.js.
    const MARGIN = 32;
    // The blurred picture has no fine detail, so a canvas at a third of the CSS size,
    // stretched by the browser, looks the same as a full-resolution one.
    const DOWNSCALE = 3;
    // Blur on the canvas itself where supported (cheap at this size); otherwise fall
    // back to a CSS blur on the element.
    const canvasBlur = (() => {
      const t = document.createElement("canvas").getContext("2d");
      if (!("filter" in t)) return false;
      t.filter = "blur(2px)";
      return t.filter === "blur(2px)";
    })();
    const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    const STEPS_PER_SEC = knob("--fluid-steps-per-sec");
    const FRAME_MS = 1000 / knob("--fluid-fps");
    const MAX_STEPS = 6; // at most this many steps per displayed frame (50 ms at 120 steps/s)
    const SCROLL_FEEDBACK = knob("--fluid-scroll-feedback") > 0;
    // The worker cannot read CSS, so it gets the knobs it needs from here.
    const config = {};
    for (const name of ["--fluid-speed", "--fluid-viscosity", "--fluid-interface-viscosity", "--fluid-stream-sharpness",
      "--fluid-slowest-stream", "--fluid-swirl", "--fluid-swirl-drag", "--fluid-mixing", "--fluid-contrast",
      "--fluid-scroll-feedback", "--fluid-scroll-coupling", "--fluid-scroll-carry", "--fluid-steps-per-sec"]) config[name] = knob(name);
    // The current theme's colours (--fluid-* in the theme blocks of knobs.css).
    function palette() {
      return {
        low: knobRGB("--fluid-calm"),     // slowest flow
        ramp: [knobRGB("--fluid-liquid-a"), knobRGB("--fluid-liquid-mix"), knobRGB("--fluid-liquid-b")],
        tintK: knob("--fluid-lift"),      // the fastest flow lifts this much toward white
        depth: knob("--fluid-depth"),     // how far the fastest flow goes toward the liquid's hue
      };
    }

    // ---- The connection to the simulation ----
    // A worker where possible. If it cannot start (a page opened from disk, say), the
    // same code is loaded as a script and runs here; the last state is replayed to it.
    const latest = {}; // the latest config, init and colors messages, for a replay
    let send;
    function fallback() {
      send = (() => {
        const queue = [latest.config, latest.init, latest.colors].filter(Boolean);
        let handle = null;
        const script = el("script", { src: "assets/js/fluid.js" });
        script.onload = () => {
          let first = true;
          const local = window.createFluid(queue.shift().config, (msg) => setTimeout(receive, 0, msg));
          handle = (msg) => { if (first && msg.config) return; first = false; local(msg); };
          queue.forEach(handle);
        };
        document.head.append(script);
        return (msg) => (handle ? handle(msg) : queue.push(msg));
      })();
    }
    try {
      const worker = new Worker("assets/js/fluid.js");
      worker.onmessage = (e) => receive(e.data);
      worker.onerror = (e) => { e.preventDefault(); worker.terminate(); fallback(); };
      send = (msg) => worker.postMessage(msg);
    } catch {
      fallback();
    }
    const post = (msg) => {
      if (msg.config || msg.type === "init" || msg.type === "colors") latest[msg.config ? "config" : msg.type] = msg;
      send(msg);
    };
    post({ config });

    let gen = 0, cv = 0, warmed = false, inFlight = false;
    let raf = 0, running = false, held = false, holds = 0; // paused while a short animation plays (see hold)
    const colourWaits = []; // theme switches waiting for their first frame (see retheme)

    // Draw a frame from the worker and pass it to the glass.
    function receive(m) {
      if (m.type !== "frame" || m.gen !== gen) return;
      if (m.tick) inFlight = false;
      const { NX, NY, sidePad, cropX } = m;
      if (field.width !== NX + 2 * sidePad || field.height !== NY) {
        field.width = NX + 2 * sidePad;
        field.height = NY;
      }
      const img = new ImageData(m.pixels, NX, NY);
      fctx.fillStyle = "rgb(" + m.low.join(",") + ")";
      fctx.fillRect(0, 0, sidePad, NY);
      fctx.fillRect(sidePad + NX, 0, sidePad, NY);
      fctx.putImageData(img, sidePad, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      // Smoothing filter: a blur of about one cell hides the upscaled grid (with less,
      // the grid shows as a faint chequer where colours change quickly).
      ctx.filter = canvasBlur ? `blur(${(m.cell / DOWNSCALE).toFixed(2)}px)` : "none";
      ctx.drawImage(field, cropX, 0, field.width - 2 * cropX, NY, 0, 0, canvas.width, canvas.height);
      ctx.filter = "none";
      // Glass reads the completed colour grid, never pixels from the UI.
      canvas.dispatchEvent(new CustomEvent("fluidframe", { detail: { img, w: m.w, h: m.h, margin: m.margin } }));
      for (let i = colourWaits.length - 1; i >= 0; i--) {
        if (m.cv >= colourWaits[i].cv) colourWaits.splice(i, 1)[0].done();
      }
      if (!warmed) {
        // The first frame of a new grid: the flow has filled the screen.
        warmed = true;
        canvas.style.filter = canvasBlur ? "" : `blur(${m.cell.toFixed(1)}px)`;
        canvas.classList.add("is-ready");
        start();
      }
    }

    // A new viewport: resize the canvas and have the worker rebuild and develop the grid.
    function reset() {
      gen++;
      warmed = inFlight = false;
      const w = innerWidth, h = innerHeight + 2 * MARGIN;
      canvas.width = Math.ceil((w + 2 * MARGIN) / DOWNSCALE);
      canvas.height = Math.ceil(h / DOWNSCALE);
      canvas.classList.remove("is-ready");
      const target = knob(w < 700 ? "--fluid-cells-phone" : "--fluid-cells") * (lowEnd ? knob("--fluid-cells-low-end") : 1); // cell budget
      post({ type: "init", gen, w, h: innerHeight, target, colors: palette(), cv });
    }

    // Follow display refreshes, with a 30 FPS budget. Carry the fractional frame
    // interval forward on displays that aren't exact multiples of 30 Hz. If the worker
    // is still busy with the last tick, the steps wait for the next frame (capped), so
    // a slow device slows the flow down instead of queueing work.
    let acc = 0, lastT = null, nextT = 0, owed = 0, owedMs = 0;
    function loop(t) {
      raf = requestAnimationFrame(loop);
      if (t + 0.1 < nextT) return; // allow for timestamp rounding
      const dt = lastT === null ? FRAME_MS : t - lastT;
      // Discard missed frames after a stall instead of trying to catch up.
      nextT = (lastT === null || t - nextT >= FRAME_MS ? t : nextT) + FRAME_MS;
      lastT = t;
      acc += (dt * STEPS_PER_SEC) / 1000;
      const n = Math.floor(acc + 1e-8); // avoid losing a step to rounding
      acc -= n;
      owed = Math.min(MAX_STEPS, owed + n);
      owedMs += dt;
      if (!owed || inFlight) return;
      inFlight = true;
      post({ type: "tick", gen, steps: owed, dt: owedMs, scrollY });
      owed = owedMs = 0;
    }
    function start() {
      if (running || held || !warmed || reduceMotion || saveData || document.hidden) return;
      running = true;
      post({ type: "start", scrollY });
      lastT = null;
      nextT = acc = owed = owedMs = 0;
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    // The full-screen canvas sits behind the page and ignores pointer events.
    // Listen on the window, leaving controls and keyboard activation alone.
    addEventListener("click", (e) => {
      if (!running || e.button !== 0 || !e.detail || e.defaultPrevented) return;
      if (e.target.closest("a, button, input, select, textarea, label, [role='button'], [contenteditable]")) return;
      post({ type: "poke", x: e.clientX, y: e.clientY });
    }, { passive: true });

    reset(); // reduced motion: start() does nothing, so one developed still frame stays

    let rT, lastW = innerWidth, lastH = innerHeight;
    addEventListener("resize", () => {
      clearTimeout(rT);
      rT = setTimeout(() => {
        // Ignore small height changes from mobile browser chrome.
        if (innerWidth === lastW && Math.abs(innerHeight - lastH) < lastH * 0.15) return;
        lastW = innerWidth;
        lastH = innerHeight;
        stop();
        reset();
      }, 200);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else start();
    });

    return {
      // New theme colours. Resolves once a frame in them is drawn (or after a short
      // wait), so the theme wave can reveal the new fluid from its first frame.
      retheme() {
        cv++;
        post({ type: "colors", colors: palette(), cv });
        if (!warmed) return Promise.resolve();
        return new Promise((resolve) => {
          const wait = { cv, done: resolve };
          colourWaits.push(wait);
          setTimeout(() => { const i = colourWaits.indexOf(wait); if (i >= 0) colourWaits.splice(i, 1); resolve(); }, 120);
        });
      },
      // Freeze the simulation (keeping its last frame) so a short animation such as
      // the theme wave or a sliding thumb gets the whole frame budget; release it to
      // carry on. Holds are counted, so overlapping animations each release their own.
      hold(on) {
        holds = Math.max(0, holds + (on ? 1 : -1));
        held = holds > 0;
        if (held) stop();
        else start();
      },
    };
  })();
})();
