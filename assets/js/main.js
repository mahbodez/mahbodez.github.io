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
      activeFilter = f.id;
      filterWrap.querySelectorAll(".filter").forEach((x) => x.setAttribute("aria-pressed", x.dataset.id === f.id ? "true" : "false"));
      renderPubs();
    });
    filterWrap.append(b);
  });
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
   */
  const themeBtn = $("#themeToggle");
  function applyTheme(next) {
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    flow.retheme();
  }
  // The front moves at a fixed speed in CSS pixels, so the wave looks the same on a
  // phone and on a wide monitor; a larger screen only takes longer to fill.
  const WAVE_SPEED = 1.68;   // px per ms once under way
  const WAVE_BURST = 90;     // extra px covered in the first instants (a quick pop)
  const WAVE_BURST_MS = 100; // time constant of that pop
  const waveRadius = (ms) => WAVE_SPEED * ms + WAVE_BURST * (1 - Math.exp(-ms / WAVE_BURST_MS));
  function makeWave(cx, cy) {
    const N = 160, TAU = Math.PI * 2, STEP = 1000 / 60;
    const lobes = [[3, 0.1], [5, 0.065], [8, 0.04], [13, 0.022]].map(([k, a]) => ({
      k,
      a: a * (0.7 + Math.random() * 0.6),
      p: Math.random() * TAU,
      w: (Math.random() < 0.5 ? -1 : 1) * (0.003 + Math.random() * 0.004), // drift, rad per ms
    }));
    // The edge at time ms, as N points around the button.
    const shape = (ms) => {
      const r0 = waveRadius(ms);
      const wob = Math.min(1, ms / 160); // ripples grow in as the wave leaves the button
      const pts = new Array(N);
      for (let j = 0; j < N; j++) {
        const th = (j / N) * TAU;
        let m = 1;
        for (const l of lobes) m += l.a * wob * Math.sin(l.k * th + l.p + l.w * ms);
        pts[j] = [cx + r0 * m * Math.cos(th), cy + r0 * m * Math.sin(th)];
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
      const poly = shape(ms).map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",");
      frames.push({ clipPath: `polygon(${poly})`, offset: total ? ms / total : 1 });
      if (ms >= total) break;
    }
    return { cx, cy, shape, frames, duration: total };
  }

  // Rim colours per target theme: an iridescent sweep (blue, violet, cyan) plus a
  // bright core line. On a dark target it is added as light; on a light one it is
  // painted normally with deeper hues so it stays visible.
  const RIM = {
    dark: { stops: ["#2997ff", "#bf5af2", "#64d2ff", "#2997ff"], core: "rgba(255,255,255,.9)", glow: "rgba(110,140,255,.9)", blend: "lighter" },
    light: { stops: ["#0a6fe0", "#8e3fd6", "#1aa3d9", "#0a6fe0"], core: "rgba(255,255,255,.95)", glow: "rgba(70,90,220,.55)", blend: "source-over" },
  };
  function drawRim(ctx, wave, ms, look) {
    const { width, height } = ctx.canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const dpr = width / innerWidth;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pts = wave.shape(ms);
    const path = new Path2D();
    pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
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
    for (const [w, a] of [[90, 0.06], [52, 0.09], [26, 0.14], [10, 0.22]]) {
      ctx.globalAlpha = a * fadeIn;
      ctx.lineWidth = w;
      ctx.stroke(path);
    }
    ctx.restore();
    // The glowing edge itself.
    ctx.globalAlpha = fadeIn;
    ctx.shadowColor = look.glow;
    ctx.shadowBlur = 22;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = grad;
    ctx.stroke(path);
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = look.core;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    if (!document.startViewTransition || reduceMotion) return applyTheme(next);
    const b = themeBtn.getBoundingClientRect();
    const wave = makeWave(b.left + b.width / 2, b.top + b.height / 2);
    const root = document.documentElement;
    const rim = el("canvas", { class: "wave-rim", "aria-hidden": "true" });
    const dpr = Math.min(devicePixelRatio || 1, 2);
    rim.width = Math.round(innerWidth * dpr);
    rim.height = Math.round(innerHeight * dpr);
    const ctx = rim.getContext("2d");
    root.classList.add("theme-wave");
    // The rim is added inside the update, so it exists only in the new state.
    const vt = document.startViewTransition(() => {
      applyTheme(next);
      document.body.append(rim);
    });
    vt.ready.then(() => {
      const anim = root.animate(wave.frames, { duration: wave.duration, easing: "linear", pseudoElement: "::view-transition-new(root)" });
      const look = RIM[next];
      const tick = () => {
        if (!rim.isConnected) return;
        drawRim(ctx, wave, Math.min(wave.duration, anim.currentTime ?? 0), look);
        if (anim.playState === "running") requestAnimationFrame(tick);
      };
      tick();
    }).catch(() => {});
    vt.finished.finally(() => {
      rim.remove();
      root.classList.remove("theme-wave");
    });
  });

  /* ---------------- Background: live lattice-Boltzmann flow (D2Q9) ----------------
   * A click sends a weak ripple through the fluid. Fluid flows
   * down from the top inlet to the open bottom, with stationary no-slip side
   * walls. Drifting waves vary the inlet velocity. The shear
   * between faster and slower streams rolls up into eddies as the fluid crosses the
   * screen. Slowly drifting waves fold the streams into broad swirls
   * (see updateForcing). Brightness shows speed. Hue tracks the mixture of blue
   * and purple streams entering side by side along the top inlet. Runs on the CPU
   * on a coarse grid (one fused stream-and-collide pass per step). The grid is drawn, blurred
   * by about one cell, into a small canvas at a third of the screen resolution, and the browser stretches that to full
   * size; the blur hides the blocky look of the low resolution. It redraws 30 times a
   * second, which is plenty for a slow flow and keeps the glass panels' backdrop blur
   * cheap. Pauses while the tab is hidden; shows a still frame with reduced motion or
   * data-saver on, and uses a coarser grid on low-end devices.
   */
  const flow = (function () {
    const canvas = $("#flow");
    const ctx = canvas.getContext("2d");
    const field = document.createElement("canvas");
    const fctx = field.getContext("2d");

    // D2Q9 lattice in grid coordinates (y grows downward): rest, E, S, W, N, SE, SW, NW, NE
    const EX = [0, 1, 0, -1, 0, 1, -1, -1, 1];
    const EY = [0, 0, 1, 0, -1, 1, 1, -1, -1];
    const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
    const U0 = 0.09; // mean inlet speed in lattice units
    const NU = 0.01; // viscosity in lattice units (damps the smallest swirls)
    const INTERFACE_NU = 0.025; // extra viscosity where the two liquids meet
    const SHARP = 5; // how sharply the inlet noise is split into streams; softer edges
                     // give thicker shear layers, which roll up into larger eddies
    const omega = 1 / (3 * NU + 0.5);
    const INLET_MIN = 0.6;   // slowest inlet stream, in units of U0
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
    let w = 0, h = 0, raf = 0, running = false;
    let colors;

    // Colour model, with histogram equalisation:
    //  - Brightness comes from the flow speed. Each cell's speed is replaced by its rank
    //    among all cells (a running, smoothed histogram turned into a cumulative
    //    distribution), so brightness is spread evenly over a fixed range that stops
    //    short of black and white, whatever the flow is doing.
    //  - Hue follows the local blue fraction, with indigo at an even mix.
    const THEMES = {
      dark: {
        low: [26, 24, 48],      // slowest flow: deep indigo-grey, never black
        ramp: [[191, 90, 242], [143, 107, 255], [41, 151, 255]], // --grad: purple, indigo, blue
        tintK: 0.12,            // the fastest flow lifts slightly toward white
        depth: 1,
      },
      light: {
        low: [198, 199, 207],   // slowest flow: a little below --bg, never white
        ramp: [[125, 47, 166], [91, 63, 196], [0, 88, 184]],      // light --grad
        tintK: 0,
        depth: 0.66,            // how far the fastest flow goes toward the deep hue
      },
    };
    const HIST_BINS = 512;
    const HIST_MS = 2000;       // time constant of the running histogram
    const HIST_CLIP = 3;        // contrast limit (see makeEqualiser)
    function palette() {
      return THEMES[document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"];
    }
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
    colors = palette();

    // The canvas overhangs the screen by this much on every side (see .fluid-bg), so the
    // blur never fades into transparent edges.
    const MARGIN = 32;
    let sidePad, cropX;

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
    let blurPx = 0;

    function init() {
      w = innerWidth;
      h = innerHeight + 2 * MARGIN;
      canvas.width = Math.ceil((w + 2 * MARGIN) / DOWNSCALE);
      canvas.height = Math.ceil(h / DOWNSCALE);

      const target = (w < 700 ? 9000 : 22000) * (lowEnd ? 0.6 : 1); // cell budget
      const cell = Math.sqrt((w * h) / target);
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
      // Smoothing filter: a blur of about one cell hides the upscaled grid (with less,
      // the grid shows as a faint chequer where colours change quickly).
      blurPx = cell / DOWNSCALE;
      canvas.style.filter = canvasBlur ? "" : `blur(${cell.toFixed(1)}px)`;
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
      field.width = NX + 2 * sidePad;
      field.height = NY;
      img = fctx.createImageData(NX, NY);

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
      canvas.classList.remove("is-ready");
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
    const SWIRL_FORCE = 0.00015;
    const SWIRL_DRAG = 0.0016;
    // Fade stirring near the top and steer a thin strip toward the inlet.
    const INLET_CLEAR = 0.3;     // fraction of the shorter side over which forcing fades in
    const SPONGE = 0.05;         // inlet strip, fraction of height
    const SPONGE_PULL = 0.05;    // steering rate at the edge, per step (fades across the strip)
    // Viscous coupling to the moving page. A short relaxation time gives the
    // fluid inertia on starts, stops and reversals, including single wheel ticks.
    const SCROLL_FEEDBACK = false;
    const SCROLL_TAU = 0.13; // seconds
    const SCROLL_COUPLING = 0.085; // fraction of page velocity transferred to the flow
    const SCROLL_LIMIT = 0.78 * U0;
    const SCROLL_CARRY = 0.32; // extra fraction of page travel carried by the central stream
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
      const dy = scrollY - lastScrollY;
      lastScrollY = scrollY;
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

    // The full-screen canvas sits behind the page and ignores pointer events.
    // Listen on the window, leaving controls and keyboard activation alone.
    addEventListener("click", (e) => {
      if (!running || e.button !== 0 || !e.detail || e.defaultPrevented) return;
      if (e.target.closest("a, button, input, select, textarea, label, [role='button'], [contenteditable]")) return;
      const x0 = e.clientX * (NX - 2) / w + 0.5;
      const y0 = (e.clientY + MARGIN) * NY / h - 0.5;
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
    }, { passive: true });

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
    const DIFFUSIVITY = 0.005; // cells² per lattice step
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
    function render() {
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
      fctx.fillStyle = "rgb(" + low.join(",") + ")";
      fctx.fillRect(0, 0, sidePad, NY);
      fctx.fillRect(sidePad + NX, 0, sidePad, NY);
      fctx.putImageData(img, sidePad, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.filter = canvasBlur ? `blur(${blurPx.toFixed(2)}px)` : "none";
      ctx.drawImage(field, cropX, 0, field.width - 2 * cropX, NY, 0, 0, canvas.width, canvas.height);
      ctx.filter = "none";
      // Glass reads the completed colour grid, never pixels from the UI.
      canvas.dispatchEvent(new CustomEvent("fluidframe", { detail: { img, w, h, margin: MARGIN } }));
    }

    // Let the inflow fill the whole screen before showing it, in small chunks so the
    // page stays responsive.
    let warmSteps, warm = 0, warmTimer;
    function warmUp() {
      if (document.hidden) return;
      const t0 = performance.now();
      while (warm < warmSteps && performance.now() - t0 < 12) { step(); warm++; }
      if (warm < warmSteps) {
        warmTimer = setTimeout(warmUp, 0);
        return;
      }
      render();
      canvas.classList.add("is-ready");
      start();
    }

    // Follow display refreshes, with a 30 FPS budget. Carry the fractional
    // frame interval forward on displays that aren't exact multiples of 30 Hz.
    const STEPS_PER_SEC = 120;
    const FRAME_MS = 1000 / 30;
    const MAX_STEPS = 6; // at most 50 ms of simulation per displayed frame
    let acc = 0, lastT = null, nextT = 0;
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
      const steps = Math.min(MAX_STEPS, n);
      if (SCROLL_FEEDBACK && steps && dt > 0) transferScroll(dt);
      for (let i = 0; i < steps; i++) step();
      if (n) render();
    }
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    function start() {
      if (running || reduceMotion || saveData || document.hidden) return;
      running = true;
      lastScrollY = scrollY;
      carrySpeed = 0;
      scrollTail = 0;
      lastT = null;
      nextT = acc = 0;
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      clearTimeout(warmTimer);
      running = false;
      cancelAnimationFrame(raf);
    }

    init();
    warmUp(); // reduced motion: start() does nothing, so one developed still frame stays

    let rT, lastW = innerWidth, lastH = innerHeight;
    addEventListener("resize", () => {
      clearTimeout(rT);
      rT = setTimeout(() => {
        // Ignore small height changes from mobile browser chrome.
        if (innerWidth === lastW && Math.abs(innerHeight - lastH) < lastH * 0.15) return;
        lastW = innerWidth;
        lastH = innerHeight;
        stop();
        init();
        warmUp();
      }, 200);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else if (warm < warmSteps) warmUp();
      else start();
    });

    return {
      retheme() {
        colors = palette();
        render();
      },
    };
  })();
})();
