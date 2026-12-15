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
      <div class="hl__top"><span class="tag">${esc(h.tag)}</span><span class="hl__venue">${esc(h.venue)}</span></div>
      <h3>${esc(h.title)}</h3>
      <p>${esc(h.text)}</p>
      <div class="hl__links">
        <a href="https://doi.org/${h.doi}" target="_blank" rel="noopener">Read paper ↗</a>
        ${h.code ? `<a href="${h.code}" target="_blank" rel="noopener">Code ↗</a>` : ""}
      </div>`;
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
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
  $("#themeToggle").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    flow.retheme();
  });

  /* ---------------- Background: live lattice-Boltzmann flow (D2Q9) ----------------
   * A fixed, full-page fluid layer behind everything. It does not react to the page,
   * the pointer or scrolling. Fluid enters at the left edge and leaves at the right;
   * top and bottom wrap around. Nothing inside the domain is forced: the only input is
   * the inlet velocity, which is randomised with fractal noise (several octaves along
   * the edge, each drifting at random in time). The shear between faster and slower
   * streams rolls up into eddies on its own as the fluid crosses the screen.
   * Colour shows vorticity. Runs on the CPU on a coarse grid that is upscaled and then
   * blurred by about one cell on the GPU, which hides the blocky look of the low
   * resolution. Pauses while the tab is hidden.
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
    const NU = 0.006; // viscosity in lattice units
    const SHARP = 10; // how sharply the inlet noise is split into streams
    const omega = 1 / (3 * NU + 0.5);
    // Inlet noise: waves along the left edge (whole cycles, so the edge wraps cleanly).
    // Finer octaves are weaker and change faster.
    const INLET = [
      { m: 1, amp: 0.3, rate: 0.004 },
      { m: 2, amp: 0.24, rate: 0.006 },
      { m: 3, amp: 0.18, rate: 0.009 },
      { m: 5, amp: 0.13, rate: 0.013 },
      { m: 8, amp: 0.09, rate: 0.018 },
      { m: 13, amp: 0.06, rate: 0.025 },
    ];

    let NX, NY, N, f, g, ux, uy, img, inU, inV, waves;
    let w = 0, h = 0, raf = 0, running = false;
    let colors = palette();

    function palette() {
      const light = document.documentElement.getAttribute("data-theme") === "light";
      return light
        ? { bg: [207, 208, 214], glow: [150, 160, 205], pos: [0, 92, 200], neg: [120, 50, 170], gain: 0.5 }
        : { bg: [3, 4, 9], glow: [70, 78, 150], pos: [41, 151, 255], neg: [191, 90, 242], gain: 0.55 };
    }

    // The canvas overhangs the screen by this much on every side (see .fluid-bg), so the
    // blur never fades into transparent edges.
    const MARGIN = 32;

    function init() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth + 2 * MARGIN;
      h = innerHeight + 2 * MARGIN;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = w < 700 ? 9000 : 22000; // cell budget
      const cell = Math.sqrt((w * h) / target);
      NX = Math.max(60, Math.round(w / cell));
      NY = Math.max(40, Math.round(h / cell));
      N = NX * NY;
      // Smoothing filter: a blur of about one cell hides the upscaled grid.
      canvas.style.filter = `blur(${(cell * 0.85).toFixed(1)}px)`;
      f = new Float32Array(9 * N);
      g = new Float32Array(9 * N);
      ux = new Float32Array(N);
      uy = new Float32Array(N);
      inU = new Float32Array(NY);
      inV = new Float32Array(NY);
      field.width = NX;
      field.height = NY;
      img = fctx.createImageData(NX, NY);

      // Each inlet wave has a streamwise and a transverse part with their own phases.
      waves = INLET.map((o) => ({
        ...o,
        pu: Math.random() * 6.28, pv: Math.random() * 6.28,
        wu: 0, wv: 0, // phase speeds (wander at random)
        au: Math.random(), av: Math.random(), // strengths (wander at random)
      }));
      for (let c = 0; c < N; c++) setEq(f, c, 1, U0, 0);
      warm = 0;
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
      for (let y = 0; y < NY; y++) {
        const t = (2 * Math.PI * y) / NY;
        let du = 0, dv = 0;
        for (const o of waves) {
          du += o.amp * o.au * Math.sin(o.m * t + o.pu);
          dv += o.amp * o.av * Math.sin(o.m * t + o.pv);
        }
        // tanh sharpens the noise into faster and slower streams with thin shear layers
        // between them; those layers are what roll up into eddies downstream.
        inU[y] = U0 * (1 + 0.5 * Math.tanh(SHARP * du));
        inV[y] = U0 * 0.15 * Math.tanh(SHARP * dv);
      }
    }

    function step() {
      updateInlet();
      for (let y = 0; y < NY; y++) {
        for (let x = 0; x < NX; x++) {
          const c = y * NX + x;
          const f0 = f[c], f1 = f[N + c], f2 = f[2 * N + c], f3 = f[3 * N + c], f4 = f[4 * N + c];
          const f5 = f[5 * N + c], f6 = f[6 * N + c], f7 = f[7 * N + c], f8 = f[8 * N + c];
          let rho = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8;
          let vx = (f1 + f5 + f8 - f3 - f6 - f7) / rho;
          let vy = (f2 + f5 + f6 - f4 - f7 - f8) / rho;
          // Safety net: a cell that has gone unphysical is reset to calm flow.
          let om = omega;
          if (!(rho > 0.7 && rho < 1.4)) { rho = 1; vx = U0; vy = 0; om = 1; for (let k = 0; k < 9; k++) f[k * N + c] = 0; }
          ux[c] = vx;
          uy[c] = vy;
          const u2 = 1.5 * (vx * vx + vy * vy);
          for (let k = 0; k < 9; k++) {
            const tx = x + EX[k];
            if (tx < 0 || tx >= NX) continue; // edge columns are set below
            let ty = y + EY[k];
            if (ty < 0) ty += NY; else if (ty >= NY) ty -= NY; // top and bottom wrap around
            const eu = EX[k] * vx + EY[k] * vy;
            const fk = f[k * N + c];
            g[k * N + ty * NX + tx] = fk + om * (W[k] * rho * (1 + 3 * eu + 4.5 * eu * eu - u2) - fk);
          }
        }
      }
      for (let y = 0; y < NY; y++) {
        setEq(g, y * NX, 1, inU[y], inV[y]); // inlet: the only place the flow is driven
        const r = y * NX + NX - 1;
        for (let k = 0; k < 9; k++) g[k * N + r] = g[k * N + r - 1]; // open outlet
      }
      const tmp = f; f = g; g = tmp;
    }

    function render() {
      const d = img.data;
      const [br, bg, bb] = colors.bg, [lr, lg, lb] = colors.glow, [pr, pg, pb] = colors.pos, [nr, ng, nb] = colors.neg;
      const gain = colors.gain;
      for (let y = 0; y < NY; y++) {
        const yu = y === NY - 1 ? 0 : y + 1, yd = y === 0 ? NY - 1 : y - 1;
        for (let x = 0; x < NX; x++) {
          const xr = x === NX - 1 ? x : x + 1, xl = x === 0 ? x : x - 1;
          const c = y * NX + x, o = c * 4;
          const curl = (uy[y * NX + xr] - uy[y * NX + xl]) * (2 / (xr - xl)) - (ux[yu * NX + x] - ux[yd * NX + x]);
          const v = Math.max(-1, Math.min(1, curl * 30)) || 0;
          const av = Math.abs(v), sq = Math.sqrt(av);
          const a = sq * Math.sqrt(sq) * gain; // |v|^0.75
          // A faint glow from the flow speed fills the zero-vorticity seams between eddies,
          // so they never drop to flat black.
          const du = ux[c] - U0, sp = 0.1 + Math.min(1, Math.sqrt(du * du + uy[c] * uy[c]) * 10) * 0.2 || 0;
          const r0 = br + (lr - br) * sp, g0 = bg + (lg - bg) * sp, b0 = bb + (lb - bb) * sp;
          const [cr, cg, cb] = v > 0 ? [pr, pg, pb] : [nr, ng, nb];
          d[o] = r0 + (cr - r0) * a;
          d[o + 1] = g0 + (cg - g0) * a;
          d[o + 2] = b0 + (cb - b0) * a;
          d[o + 3] = 255;
        }
      }
      fctx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(field, 0, 0, w, h);
    }

    // Let the inflow fill the whole screen before showing it, in small chunks so the
    // page stays responsive.
    let WARM_STEPS = 2600, warm = 0;
    function warmUp(done) {
      WARM_STEPS = Math.round((NX * 1.3) / U0);
      const t0 = performance.now();
      while (warm < WARM_STEPS && performance.now() - t0 < 30) { step(); warm++; }
      if (warm < WARM_STEPS) return void setTimeout(() => warmUp(done), 0);
      render();
      canvas.classList.add("is-ready");
      done && done();
    }

    // Time-based stepping: the same flow speed on 60 Hz and 144 Hz screens.
    const STEPS_PER_SEC = 180;
    let acc = 0, lastT = 0, lastDraw = 0;
    function loop(t) {
      const dt = lastT ? Math.min(50, t - lastT) : 16;
      lastT = t;
      acc += (dt * STEPS_PER_SEC) / 1000;
      const n = Math.min(5, Math.floor(acc));
      acc -= n;
      for (let i = 0; i < n; i++) step();
      // Draw at most ~60 times a second; the flow itself is slow and smooth.
      if (n && t - lastDraw > 15) { render(); lastDraw = t; }
      raf = requestAnimationFrame(loop);
    }
    function start() {
      if (running || reduceMotion || document.hidden || warm < WARM_STEPS) return;
      running = true;
      lastT = 0;
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    init();
    warmUp(start); // reduced motion: start() does nothing, so one developed still frame stays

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
        warmUp(start);
      }, 200);
    });
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

    return {
      retheme() {
        colors = palette();
        render();
      },
    };
  })();
})();
