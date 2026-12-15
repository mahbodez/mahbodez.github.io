# mahbod.github.io

Personal portfolio of **Mahbod Issaiy, M.D.**: physician, PhD student at Universitat de Barcelona, and AI researcher in medical imaging.

A static site: plain HTML, CSS and JavaScript with no build step. It updates its own content and deploys to GitHub Pages through GitHub Actions.

## Structure

```
index.html                         page shell and section layout
assets/css/style.css               styles (dark and light themes)
assets/js/data.js                  hand-written content: highlights, interests, hobbies, experience, skills, talks, languages, certificates, project blurbs (the bio text is in index.html)
assets/js/generated.js             fetched content (do not edit by hand)
assets/js/main.js                  rendering, filters, chart, background fluid simulation
assets/js/glass.js                 fluid sampling and refraction for visible glass surfaces
assets/img/                        favicon and project images
scripts/update-content.mjs         fetches the data behind generated.js
scripts/content.config.json        ORCID id, PubMed query, GitHub user, PyPI packages, exclusions
.github/workflows/update-and-deploy.yml
```

## Background simulation

A live lattice-Boltzmann (D2Q9) fluid simulation fills the page background. Clicking the background sends a single soft ripple outward from the click point. Links and form controls do not trigger it. Scroll feedback is currently disabled by SCROLL_FEEDBACK in assets/js/main.js. Both colours enter in alternating streams along the top and flow toward the open bottom. The left and right edges are stationary no-slip walls. Half-way bounce-back reverses incoming lattice populations at each wall, and a zero normal concentration gradient keeps the liquids from diffusing through the walls. The simulation aligns these boundaries with the visible page edges and pads the image separately for blur.

Five drifting waves vary the inlet velocity, which tapers to zero at the sides. Six overlapping waves stir broad swirls inside the channel. A gentle controller maintains the mean downward flow against wall drag. The boundaries between streams drift slowly. The simulation tracks the blue fraction in each cell, carries it with the local velocity and lets it diffuse gradually into neighbouring cells. An even mix appears indigo. Viscosity increases where the two liquids meet, so adjacent streams drag each other along. INTERFACE_NU controls this extra friction independently of colour diffusion. The diffusion rate is controlled by DIFFUSIVITY in assets/js/main.js. Brightness normally follows flow speed, equalised against a running histogram with a contrast limit to keep calm regions smooth. It runs on the CPU on a coarse grid of about 22,000 cells (9,000 on phones, and 40% fewer on devices with four or fewer cores or 4 GB or less memory), with streaming and collision fused into one pass per step. The grid is drawn, blurred by about one cell, into a canvas at a third of the screen resolution, which the browser stretches to full size, and it follows the display refresh rate up to 30 frames per second on average. It targets 120 simulation steps per second and limits each frame to six steps to avoid bursts of work after a stall. The simulation pauses while the tab is hidden. With reduced motion or data saver turned on, it shows a single still frame. To keep text readable, the hero and section headings sit on wide, faint pools of the page colour, and the cards use thicker frosted glass.

## How auto-updating works

A GitHub Actions workflow runs every day at 05:17 UTC, on every push to `main`, and on demand (**Actions → Update content and deploy → Run workflow**). It does three things:

1. Runs `scripts/update-content.mjs`, which collects:
   - **Publications** from PubMed (`Issaiy M[Author]`) and ORCID, merged by DOI, with journal names and author lists from Crossref. First-author and sole-author papers are detected automatically. Topic tags come from keywords in the title, and a "New" badge shows for 120 days after publication.
   - **Repositories** from GitHub: public, non-fork and not archived, with description, language, stars, latest release and last push date.
   - **Packages** from PyPI: the packages listed in the config, plus any repository that publishes a PyPI package under the same name and links back to this GitHub account.
   - **Datasets and software releases** from Zenodo.
2. Commits `assets/js/generated.js` if anything changed.
3. Deploys the site to GitHub Pages.

If a source is down, the script keeps that section's previous data, so an outage never empties the page.

A new public repository appears under **Additional repositories** with its GitHub description. To give it a custom write-up or an image card, add it to `projects` or `featuredProjects` in `data.js`.

LinkedIn has no public API, so experience and education stay hand-written in `data.js`.

## Adjusting fetched publications

`publicationOverrides` in `assets/js/data.js` is keyed by lower-case DOI. Each entry can set:

- `tags` to replace the automatic tags
- `code` to add a source-code link
- `title`, `journal` or `authors` to fix how the paper is displayed
- `hide: true` to leave the paper off the site

To exclude a paper or repository from fetching altogether, use `excludeDois` or `excludeRepos` in `scripts/content.config.json`.

## Local preview and manual refresh

```bash
node scripts/update-content.mjs     # optional: refresh generated.js (Node 18+)
python -m http.server 8000          # then open http://localhost:8000
```

## One-time GitHub setup

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. **Settings → Actions → General → Workflow permissions: Read and write permissions**, so the workflow can commit `generated.js`.

A repository named `mahbod.github.io` under the `mahbodez` account is served at `https://mahbodez.github.io/mahbod.github.io/`. To serve the site at `https://mahbodez.github.io/`, rename the repository to `mahbodez.github.io`. All paths are relative, so both setups work.
