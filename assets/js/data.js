/*
 * Portfolio content. Edit this file to update the site; no build step needed.
 * Sources: PubMed, ORCID 0000-0002-6407-5779, Crossref, GitHub, PyPI, Zenodo, LinkedIn.
 */
window.PORTFOLIO = {
  profile: {
    name: "Mahbod Issaiy",
    title: "M.D. · PhD student · AI researcher in medical imaging",
    location: "Barcelona, Spain",
    affiliation: "Universitat de Barcelona",
    email: "mahbodissaiy@ub.edu",
    // Optional: drop a headshot at this path and set photo to it, e.g. "assets/img/profile.webp".
    photo: "",
    links: {
      linkedin: "https://www.linkedin.com/in/mahbod-issaiy-a02b27aa",
      github: "https://github.com/mahbodez",
      orcid: "https://orcid.org/0000-0002-6407-5779",
      pubmed: "https://pubmed.ncbi.nlm.nih.gov/?term=Issaiy+M%5BAuthor%5D&sort=date",
      scholar: "https://scholar.google.com/scholar?q=%22Mahbod+Issaiy%22",
    },
  },

  interests: [
    "Medical image analysis",
    "Computer vision",
    "Deep learning for MRI & CT",
    "Generative models & image translation",
    "Multimodal (image–text) models",
    "Large language models",
    "Bayesian inference",
    "Computational hemodynamics (CFD)",
    "Stroke & neurovascular imaging",
    "Physics-based X-ray simulation",
    "Neuro-symbolic & logic constraints",
  ],

  // Interests outside research, shown under "Beyond research" in the About section.
  hobbies: ["Reading", "Podcasts", "Coding", "Video games", "Microcontroller programming", "FPGAs", "Hardware design"],

  skills: [
    {
      group: "Machine learning",
      items: ["PyTorch", "Hugging Face Accelerate", "Scikit-learn", "PyMC", "Swin-UNETR", "Diffusion UNets", "Interpretable ML"],
    },
    {
      group: "Medical imaging",
      items: ["MRI & CT", "DICOM / NIfTI", "Registration (ANTs)", "3D Slicer segmentation", "Preprocessing pipelines", "Coordinate re-parameterisation"],
    },
    {
      group: "Simulation & graphics",
      items: ["CFD hemodynamics", "COMSOL Multiphysics", "3D modelling", "3D rendering", "3ds Max", "Fusion 360", "Inkscape", "OpenGL & GLSL", "PySide6 / Qt"],
    },
    {
      group: "Research methods",
      items: ["Systematic reviews", "Meta-analysis", "DAGs", "Bayesian modelling", "Stata", "SPSS", "Study design"],
    },
    {
      group: "Languages & tools",
      items: ["Python", "C", "C++", "C#", "Verilog", "GLSL", "Git"],
    },
    {
      group: "Electronics & hardware",
      items: ["Microcontroller programming", "FPGA design", "Circuit design"],
    },
  ],

  experience: [
    {
      kind: "work",
      role: "Doctoral Student (PhD)",
      org: "Universitat de Barcelona",
      url: "https://www.ub.edu/",
      place: "Barcelona, Spain",
      start: "Jun 2026",
      end: "Present",
      points: [],
    },
    {
      kind: "honor",
      role: "Top-ranked participant, LISA 2025 Challenge",
      org: "Low-Field Pediatric Brain MRI Segmentation, MICCAI 2025",
      url: "",
      place: "Daejeon, South Korea",
      start: "2025",
      end: "",
      points: ["Competed as a single-member team; the method was published in Lecture Notes in Computer Science."],
    },
    {
      kind: "work",
      role: "Researcher",
      org: "Advanced Diagnostic and Interventional Radiology Research Center (ADIR), Tehran University of Medical Sciences",
      url: "https://adir.tums.ac.ir/",
      place: "Tehran, Iran",
      start: "Dec 2022",
      end: "Jun 2026",
      points: [
        "Developed machine-learning and deep-learning models for radiology, including MRI-to-CT synthesis and stroke imaging.",
        "Built data pipelines: report text cleaning, image extraction and anonymisation, MRI-to-CT registration and 3D segmentation.",
        "Designed and coordinated studies, and led systematic reviews and meta-analyses.",
      ],
    },
    {
      kind: "work",
      role: "General Practitioner (part-time)",
      org: "Tehransar Clinic",
      url: "",
      place: "Tehran, Iran",
      start: "Jun 2022",
      end: "Jan 2024",
      points: [],
    },
    {
      kind: "edu",
      role: "Doctor of Medicine (M.D.)",
      org: "Tehran University of Medical Sciences",
      url: "https://en.tums.ac.ir/",
      place: "Tehran, Iran",
      start: "2014",
      end: "2022",
      points: [],
    },
    {
      kind: "honor",
      role: "30th nationwide, University Entrance Examination",
      org: "Iranian National University Entrance Examination (Konkur)",
      url: "",
      place: "Iran",
      start: "2014",
      end: "", // a single date
      points: ["Ranked 30th among more than 500,000 candidates nationwide, within the top 0.01%."],
    },
  ],

  // Shown below the timeline in the Experience section.
  activities: {
    talks: [
      {
        title: "Modeling the journey of cardiac emboli: a computational fluid dynamics approach to stroke",
        venue: "16th International Iranian Stroke Congress",
        date: "Oct 2024",
        note: "Oral presentation, first author and presenter",
      },
    ],
    languages: [
      { name: "Persian", level: "Native" },
      { name: "English", level: "Full professional" },
      { name: "French", level: "A2" },
      { name: "Spanish", level: "A1" },
    ],
    certificates: [
      { name: "Mathematics for Machine Learning", issuer: "Coursera specialization" },
      { name: "Machine Learning", issuer: "Coursera specialization" },
      { name: "AI for Medicine", issuer: "Coursera specialization" },
      { name: "Generative Adversarial Networks (GANs)", issuer: "Coursera specialization" },
      { name: "Generative AI with Large Language Models", issuer: "DeepLearning.AI" },
      { name: "Diffusion Models", issuer: "DeepLearning.AI" },
      { name: "LangChain for LLM Application Development", issuer: "DeepLearning.AI" },
      { name: "ChatGPT Prompt Engineering for Developers", issuer: "DeepLearning.AI" },
      { name: "Statistics", issuer: "Coursera" },
      { name: "Epidemiology", issuer: "Coursera" },
    ],
  },

  // Research highlights shown as feature cards (first-author work).
  highlights: [
    {
      title: "Skull-base synthetic CT from routine brain MRI",
      venue: "J Imaging Inform Med · 2026",
      doi: "10.1007/s10278-026-02438-5",
      text: "A 3D Swin-UNETR generator that synthesises skull-base CT from standard T1/T2 MRI. It was validated at an independent centre, and two radiologists rated 72% of outputs diagnostically acceptable in a blinded review.",
      tag: "Deep learning",
    },
    {
      title: "Predicting stroke laterality with patient-specific CFD",
      venue: "Journal of Stroke · 2026",
      doi: "10.5853/jos.2025.01571",
      text: "Pulsatile flow simulations on CTA-derived vessel geometry track emboli from the aortic root. Combined with Bayesian logistic regression, this separated left- and right-sided cardioembolic strokes in a pilot cohort.",
      tag: "Simulation",
    },
    {
      title: "Coordinate transformations make segmentation models more data-efficient",
      venue: "LNCS · LISA 2025 challenge · 2026",
      doi: "10.1007/978-3-032-14417-1_7",
      text: "Re-parameterising low-field pediatric brain MRI into spherical and ellipsoidal grids before segmentation. Top-ranked single-member entry in the LISA 2025 challenge at MICCAI; sole-author paper with open training code.",
      tag: "Geometry",
      code: "https://github.com/mahbodez/LISA25-public",
    },
    {
      title: "ChatGPT for article screening in systematic reviews",
      venue: "BMC Med Res Methodol · 2024",
      doi: "10.1186/s12874-024-02203-8",
      text: "Zero-shot screening with GPT against PICOS criteria. It yielded few false negatives and reduced reviewer workload by 40–83%, completing in about an hour a task that takes human reviewers several days.",
      tag: "LLMs",
      code: "https://github.com/mahbodez/chatgpt_screener",
    },
  ],

  /*
   * Publications, repositories, PyPI versions and Zenodo records are fetched
   * automatically into assets/js/generated.js (see scripts/update-content.mjs).
   * Use this map, keyed by lower-case DOI, to adjust a fetched paper:
   *   tags: ai | review | imaging | sim | case | clinical   (replaces the auto tags)
   *   code: link to source code      journal / title / authors: display fixes
   *   hide: true                     to leave a paper off the site
   */
  publicationOverrides: {
    "10.1007/978-3-032-14417-1_7": {
      journal: "Lecture Notes in Computer Science · LISA 2025: Low Field Pediatric Brain MRI Segmentation and Quality Assurance",
      code: "https://github.com/mahbodez/LISA25-public",
    },
    "10.1186/s12874-024-02203-8": { code: "https://github.com/mahbodez/chatgpt_screener" },
    "10.5853/jos.2025.01571": { tags: ["sim", "imaging"] },
  },

  // Featured projects get an image card; the rest render as compact cards.
  featuredProjects: [
    {
      name: "xraysim",
      repo: "https://github.com/mahbodez/xraysim",
      image: "assets/img/projects/xraysim-splash.webp",
      imageFit: "cover",
      lang: "Python",
      blurb: "Real-time, physically grounded X-ray projection engine for synthetic radiography. Material attenuation and spectra are validated against NIST data, with GPU acceleration through NVIDIA Warp and a scene editor modelled on 3ds Max.",
      tags: ["Medical imaging", "CUDA / Warp", "Simulation"],
    },
    {
      name: "Reference Viewer 3D",
      repo: "https://github.com/mahbodez/Sculpting-Reference-Viewer-3D",
      extra: { label: "Download", url: "https://github.com/mahbodez/Sculpting-Reference-Viewer-3D/releases" },
      image: "assets/img/projects/srv3d.webp",
      imageFit: "cover",
      lang: "Python",
      blurb: "Desktop application for sculptors that aligns a 3D scan with the physical work, records named measurements, and supports study of form with matcaps, HDRI lighting, contour shading and cross-sections.",
      tags: ["3D graphics", "Desktop app", "Released"],
    },
    {
      name: "mitsuba-max",
      repo: "https://github.com/mahbodez/mitsuba-max",
      image: "assets/img/projects/mitsuba.webp",
      imageFit: "cover",
      lang: "Python",
      blurb: "Physically based Mitsuba 3 rendering inside Autodesk 3ds Max 2027, in pure Python. The scene is translated to a plain-JSON IR and rendered in a separate process that streams a progressive film back into Max.",
      tags: ["Rendering", "Plugin", "Architecture"],
    },
    {
      name: "shaderboy",
      repo: "https://github.com/mahbodez/shaderboy",
      image: "assets/img/projects/shaderboy.webp",
      imageFit: "cover",
      lang: "Python",
      blurb: "Live GLSL shader environment with multipass buffers and a language-aware editor: completion, hover documentation for about 150 built-in functions, snippets and project templates.",
      tags: ["OpenGL", "Editor", "Education"],
    },
    {
      name: "logic-lang",
      repo: "https://github.com/mahbodez/logic-lang-package",
      extra: { label: "PyPI", url: "https://pypi.org/project/logic-lang/" },
      image: "assets/img/projects/logiclang.webp",
      imageFit: "contain",
      lang: "Python · TypeScript",
      blurb: "A domain-specific language for soft (fuzzy) logic constraints on model outputs, developed for mammography classification. Distributed as a PyTorch package with a companion VS Code extension for highlighting and IntelliSense.",
      tags: ["DSL", "PyTorch", "Neuro-symbolic"],
      also: { label: "VS Code extension", url: "https://github.com/mahbodez/logic-lang-vsce" },
    },
  ],

  projects: [
    {
      name: "LISA25-public",
      repo: "https://github.com/mahbodez/LISA25-public",
      lang: "Python",
      group: "Medical imaging AI",
      blurb: "3D MRI segmentation pipeline (Swin-UNETR, diffusion UNets) trained in Cartesian, spherical and ellipsoidal coordinate spaces. Code for the LNCS paper.",
    },
    {
      name: "MammoCLIP",
      repo: "https://github.com/mahbodez/MammoCLIP",
      lang: "Jupyter Notebook",
      group: "Medical imaging AI",
      blurb: "Deep-learning framework for mammography images and clinical data: BI-RADS extraction, DICOM/JPEG preprocessing and config-driven Accelerate training.",
    },
    {
      name: "cartesian2spherical",
      repo: "https://github.com/mahbodez/cartesian2spherical",
      lang: "Python",
      group: "Medical imaging AI",
      blurb: "Convert NIfTI volumes between Cartesian and spherical grids with equal-area binning and metadata for exact inverse transforms.",
    },
    {
      name: "ellipsoidal",
      repo: "https://github.com/mahbodez/ellipsoidal",
      lang: "Python",
      group: "Medical imaging AI",
      blurb: "PCA-based ellipsoid fitting with forward and inverse ellipsoidal transforms for 3D volumes (SciPy and PyTorch backends).",
    },
    {
      name: "chatgpt_screener",
      repo: "https://github.com/mahbodez/chatgpt_screener",
      extra: { label: "Zenodo", url: "https://doi.org/10.5281/zenodo.10801229" },
      lang: "Python",
      group: "Research tooling",
      blurb: "Screens EndNote exports against PICOS criteria with the OpenAI API and writes CSV/XML decisions. Software behind the BMC paper.",
    },
    {
      name: "chatgpt_screening_analysis",
      repo: "https://github.com/mahbodez/chatgpt_screening_analysis",
      lang: "Jupyter Notebook",
      group: "Research tooling",
      blurb: "Analysis notebook comparing ChatGPT screening decisions with human raters.",
    },
    {
      name: "article-sampler",
      repo: "https://github.com/mahbodez/article-sampler",
      lang: "Python",
      group: "Research tooling",
      blurb: "Reproducible random sampling of articles from EndNote XML libraries for inter-rater checks.",
    },
    {
      name: "richtqdm",
      repo: "https://github.com/mahbodez/richtqdm",
      extra: { label: "PyPI", url: "https://pypi.org/project/richtqdm/" },
      lang: "Python",
      group: "Developer tools",
      blurb: "A tqdm-compatible progress bar rendered with Rich, adapting to terminals and Jupyter notebooks.",
    },
  ],

  // Fallback when generated.js has no Zenodo records.
  datasets: [
    {
      title: "STL Files for Non-stenotic Carotid Plaques Hemodynamic Simulation",
      where: "Zenodo · 2025",
      url: "https://doi.org/10.5281/zenodo.18066546",
    },
    {
      title: "ChatGPT Screener (software release)",
      where: "Zenodo · 2024",
      url: "https://doi.org/10.5281/zenodo.10801229",
    },
  ],
};
