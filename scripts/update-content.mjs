#!/usr/bin/env node
/*
 * Refreshes assets/js/generated.js from public sources:
 *   publications  PubMed + ORCID, with metadata from Crossref
 *   repos         GitHub (public, non-fork repositories and latest releases)
 *   pypi          PyPI (packages in the config, plus repos that publish under the same name)
 *   datasets      Zenodo
 *
 * If a source fails, the previous values for that section are kept, so one outage
 * never empties the site. `updatedAt` changes only when the content changes, so
 * the scheduled workflow commits nothing on quiet days.
 *
 * Usage: node scripts/update-content.mjs   (set GITHUB_TOKEN for higher API limits)
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "assets/js/generated.js");
const CFG = JSON.parse(await readFile(path.join(ROOT, "scripts/content.config.json"), "utf8"));
const UA = "portfolio-content-updater/1.0";
const ME = new RegExp(CFG.authorPattern, "i");

/* ---------- helpers ---------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, headers = {}, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json", ...headers } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      return await res.json();
    } catch (err) {
      if (i >= tries) throw new Error(`${url}: ${err.message}`);
      await sleep(1000 * i);
    }
  }
}

const stripTags = (s = "") => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const cleanTitle = (s = "") => stripTags(s).replace(/\.$/, "");
const normDoi = (d) => (d ? d.trim().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "") : null);

async function loadPrevious() {
  try {
    const src = await readFile(OUT, "utf8");
    return JSON.parse(src.slice(src.indexOf("{"), src.lastIndexOf("}") + 1));
  } catch {
    return { publications: [], repos: [], pypi: [], datasets: [] };
  }
}

async function section(name, prev, fn, minCount = 0) {
  try {
    const value = await fn();
    // Guard against a source that answers but returns far less than before.
    if (Array.isArray(value) && prev?.length && value.length < Math.min(minCount, prev.length)) {
      throw new Error(`only ${value.length} items (previously ${prev.length})`);
    }
    console.log(`✓ ${name}: ${Array.isArray(value) ? value.length + " items" : "ok"}`);
    return value;
  } catch (err) {
    console.warn(`✗ ${name}: ${err.message}; keeping previous data`);
    return prev ?? [];
  }
}

/* ---------- publications ---------- */
const AI_RE = /machine learning|deep learning|artificial intelligence|\bai\b|neural|chatgpt|\bgpt|language model|segmentation model|radiomics|swin|transformer|algorithm|synthetic ct|data-efficient/i;
const IMG_RE = /\bmri\b|magnetic resonance|\bct\b|computed tomograph|imaging|radiolog|ultrasound|elastography|segment|angiograph|perfusion|neuroradiolog|x-ray|radiograph/i;
const SIM_RE = /hemodynamic|simulation|computational fluid|\bcfd\b/i;
const REVIEW_RE = /systematic review|meta-analysis/i;
const CASE_RE = /case report/i;

function tagsFor({ title, journal, pubtype = [] }) {
  const text = `${title} ${journal}`;
  const types = pubtype.join(" ");
  const tags = [];
  if (AI_RE.test(text)) tags.push("ai");
  if (REVIEW_RE.test(text) || /Systematic Review|Meta-Analysis/.test(types)) tags.push("review");
  if (IMG_RE.test(text)) tags.push("imaging");
  if (SIM_RE.test(text)) tags.push("sim");
  if (CASE_RE.test(text) || /Case Reports/.test(types)) tags.push("case");
  if (!tags.some((t) => t === "ai" || t === "sim")) tags.push("clinical");
  return [...new Set(tags)];
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function pubmedDate(pubdate = "") {
  const [y, m, d] = pubdate.split(/\s+/);
  const mm = MONTHS[(m || "").slice(0, 3).toLowerCase()] || 1;
  return `${y}-${String(mm).padStart(2, "0")}-${String(parseInt(d) || 1).padStart(2, "0")}`;
}
function partsDate(parts) {
  const [y, m = 1, d = 1] = parts || [];
  return y ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
}
const initials = (given = "") => given.split(/[\s.-]+/).filter(Boolean).map((p) => p[0].toUpperCase()).join("");

async function fetchPubMed() {
  const q = encodeURIComponent(CFG.pubmedQuery);
  const search = await getJSON(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=500&term=${q}`);
  const ids = search?.esearchresult?.idlist || [];
  if (!ids.length) return [];
  const sum = await getJSON(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`);
  return ids
    .map((id) => sum.result[id])
    .filter(Boolean)
    .map((r) => {
      const id = (t) => r.articleids?.find((a) => a.idtype === t)?.value || null;
      return {
        pmid: r.uid,
        pmc: id("pmc"),
        doi: normDoi(id("doi")),
        title: cleanTitle(r.title),
        journal: r.fulljournalname,
        date: pubmedDate(r.pubdate || r.epubdate),
        authors: (r.authors || []).filter((a) => a.authtype === "Author").map((a) => a.name),
        pubtype: r.pubtype || [],
      };
    });
}

async function fetchOrcidDois() {
  const data = await getJSON(`https://pub.orcid.org/v3.0/${CFG.orcid}/works`);
  return (data?.group || [])
    .map((g) => {
      const w = g["work-summary"][0];
      const doi = (w["external-ids"]?.["external-id"] || []).find((e) => e["external-id-type"] === "doi");
      return {
        doi: normDoi(doi?.["external-id-value"]),
        title: w.title?.title?.value,
        journal: w["journal-title"]?.value,
        year: w["publication-date"]?.year?.value,
      };
    })
    .filter((w) => w.doi);
}

async function crossref(doi) {
  try {
    const data = await getJSON(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {}, 2);
    return data?.message || null;
  } catch {
    return null;
  }
}

async function fetchPublications() {
  const [pubmed, orcid] = await Promise.all([fetchPubMed(), fetchOrcidDois().catch((e) => (console.warn(`  ORCID: ${e.message}`), []))]);
  const exclude = new Set(CFG.excludeDois.map(normDoi));
  const byKey = new Map();
  for (const p of pubmed) byKey.set(p.doi || `pmid:${p.pmid}`, { ...p });
  for (const o of orcid) if (!byKey.has(o.doi)) byKey.set(o.doi, { doi: o.doi, title: o.title, journal: o.journal, date: o.year ? `${o.year}-01-01` : null, authors: [], pubtype: [] });

  const out = [];
  for (const [key, p] of byKey) {
    if (p.doi && exclude.has(p.doi)) continue;
    const cr = p.doi ? await crossref(p.doi) : null;
    if (p.doi) await sleep(150); // be gentle with Crossref
    let crAuthors = cr?.author || [];
    // Some records swap given and family names; detect it by where our own name landed.
    if (!crAuthors.some((a) => ME.test(a.family || "")) && crAuthors.some((a) => ME.test(a.given || ""))) {
      crAuthors = crAuthors.map((a) => ({ given: a.family, family: a.given }));
    }
    const authors = p.authors.length
      ? p.authors
      : crAuthors.map((a) => [a.family, initials(a.given)].filter(Boolean).join(" ")).filter(Boolean);
    const title = cleanTitle(cr?.title?.[0] || p.title || "");
    const container = (cr?.["container-title"] || []).filter(Boolean);
    const journal = container.length ? container.join(": ") : p.journal || "";
    const date = p.date || partsDate(cr?.issued?.["date-parts"]?.[0]) || null;
    const me = authors.findIndex((a) => ME.test(a)) + 1;
    out.push({
      year: date ? Number(date.slice(0, 4)) : null,
      date,
      title,
      authors: authors.join(", "),
      me,
      journal,
      doi: p.doi,
      pmid: p.pmid || undefined,
      pmc: p.pmc || undefined,
      type: cr?.type || undefined,
      tags: tagsFor({ title, journal, pubtype: p.pubtype }),
      _key: key,
    });
  }
  return out
    .filter((p) => p.title && p.year)
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || a.title.localeCompare(b.title))
    .map(({ _key, ...p }) => p);
}

/* ---------- GitHub ---------- */
async function fetchRepos() {
  const gh = { Accept: "application/vnd.github+json", ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) };
  const repos = await getJSON(`https://api.github.com/users/${CFG.github}/repos?per_page=100&type=owner&sort=pushed`, gh);
  const exclude = new Set(CFG.excludeRepos.map((s) => s.toLowerCase()));
  const keep = repos.filter((r) => !r.fork && !r.private && !r.archived && !exclude.has(r.name.toLowerCase()));
  const out = [];
  for (const r of keep) {
    const rel = await getJSON(`https://api.github.com/repos/${r.full_name}/releases/latest`, gh).catch(() => null);
    out.push({
      name: r.name,
      url: r.html_url,
      description: r.description || "",
      language: r.language || "",
      stars: r.stargazers_count,
      forks: r.forks_count,
      topics: r.topics || [],
      homepage: r.homepage || "",
      pushedAt: r.pushed_at?.slice(0, 10),
      createdAt: r.created_at?.slice(0, 10),
      release: rel ? { tag: rel.tag_name, url: rel.html_url, date: rel.published_at?.slice(0, 10) } : undefined,
    });
  }
  return out.sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
}

/* ---------- PyPI ---------- */
async function fetchPyPI(repos) {
  const owner = new RegExp(`github\\.com/${CFG.github}/`, "i");
  const candidates = [...new Set([...CFG.pypi, ...repos.map((r) => r.name)])];
  const out = [];
  for (const name of candidates) {
    const data = await getJSON(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`).catch(() => null);
    if (!data) continue;
    const info = data.info;
    const urls = [info.home_page, info.project_url, ...Object.values(info.project_urls || {})].filter(Boolean);
    // Packages named in the config are trusted; others must link back to this GitHub account.
    if (!CFG.pypi.includes(name) && !urls.some((u) => owner.test(u))) continue;
    out.push({
      name: info.name,
      version: info.version,
      summary: info.summary || "",
      url: `https://pypi.org/project/${info.name}/`,
      repo: (urls.map((u) => u.match(new RegExp(`https?://github\\.com/${CFG.github}/[\\w.-]+`, "i"))?.[0]).find(Boolean) || "").replace(/\.git$/, ""),
    });
  }
  return out;
}

/* ---------- Zenodo ---------- */
async function fetchZenodo() {
  const data = await getJSON(`https://zenodo.org/api/records?q=${encodeURIComponent(CFG.zenodoQuery)}&size=25`);
  const who = new RegExp(CFG.zenodoCreatorPattern, "i");
  const seen = new Set();
  return (data?.hits?.hits || [])
    .filter((h) => (h.metadata?.creators || []).some((c) => who.test(c.name)))
    .filter((h) => {
      const k = h.conceptrecid || h.id;
      return seen.has(k) ? false : seen.add(k);
    })
    .map((h) => ({
      title: h.metadata.title,
      type: h.metadata.resource_type?.title || "Record",
      date: h.metadata.publication_date,
      doi: h.doi || h.metadata.doi,
      url: h.doi ? `https://doi.org/${h.doi}` : h.links?.self_html,
    }));
}

/* ---------- main ---------- */
const prev = await loadPrevious();
const publications = await section("publications", prev.publications, fetchPublications, Math.ceil((prev.publications?.length || 0) * 0.8));
const repos = await section("repos", prev.repos, fetchRepos, Math.ceil((prev.repos?.length || 0) * 0.5));
const pypi = await section("pypi", prev.pypi, () => fetchPyPI(repos));
const datasets = await section("datasets", prev.datasets, fetchZenodo);

const content = { publications, repos, pypi, datasets };
const changed = JSON.stringify(content) !== JSON.stringify({ publications: prev.publications, repos: prev.repos, pypi: prev.pypi, datasets: prev.datasets });
const updatedAt = changed || !prev.updatedAt ? new Date().toISOString().slice(0, 10) : prev.updatedAt;

const body = JSON.stringify({ updatedAt, sources: ["PubMed", "ORCID", "Crossref", "GitHub", "PyPI", "Zenodo"], ...content }, null, 2);
await writeFile(OUT, `/* Generated by scripts/update-content.mjs. Do not edit by hand. */\nwindow.GENERATED = ${body};\n`);
console.log(changed ? `Content changed; updatedAt = ${updatedAt}` : "No content changes.");
