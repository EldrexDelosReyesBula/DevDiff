import { icon } from "./icons";
import { escapeHtml, type RenderedMarkdown } from "./markdown";
import {
  REPO_URL,
  TOP_NAV,
  VERSION_LABEL,
  type LoadedPage,
  type NavGroup,
} from "./site";

export interface PageTemplateInput {
  page: LoadedPage;
  pages: LoadedPage[];
  navGroups: NavGroup[];
  rendered: RenderedMarkdown;
  siteUrl: string;
  assetTags: string;
  year: number;
}

const SITE_NAME = "DevDiff";
const THEME_SCRIPT = `<script>(function(){try{var k="devdiff-theme",s=localStorage.getItem(k),d=s==="dark"||(s!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){document.documentElement.dataset.theme="light";}})();</script>`;

function absoluteUrl(siteUrl: string, path: string): string {
  return `${siteUrl.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

function jsonLdScript(value: unknown): string {
  return `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, "\\u003c")}</script>`;
}

function topNavMarkup(currentSlug: string): string {
  return TOP_NAV.map((item) => {
    const active = item.slugs.includes(currentSlug);
    return `<a href="${item.href}"${active ? ' class="active" aria-current="page"' : ""}>${item.label}</a>`;
  }).join("");
}

function brandMarkup(): string {
  return `<a class="brand" href="/" aria-label="DevDiff documentation home">
  <img class="brand-mark" src="/logo.png" alt="" width="32" height="32" />
  <span class="brand-name">DevDiff</span>
</a>`;
}

function topbarMarkup(currentSlug: string): string {
  return `<header class="topbar">
  <div class="topbar-inner">
    <button class="icon-button menu-toggle" type="button" data-menu-toggle aria-label="Open navigation" aria-controls="sidebar" aria-expanded="false">${icon("menu")}</button>
    ${brandMarkup()}
    <nav class="topnav" aria-label="Sections">${topNavMarkup(currentSlug)}</nav>
    <div class="topbar-actions">
      <button class="search-trigger" type="button" data-search-open aria-label="Search documentation" aria-haspopup="dialog">${icon("search")}<span class="search-trigger-label">Search</span><kbd data-search-kbd>Ctrl K</kbd></button>
      <button class="icon-button theme-toggle" type="button" data-theme-toggle aria-label="Switch to dark theme" title="Switch theme">
        ${icon("sun-light", "theme-icon-sun")}${icon("half-moon", "theme-icon-moon")}
      </button>
      <a class="icon-button github-link" href="${REPO_URL}" target="_blank" rel="noopener noreferrer" aria-label="DevDiff on GitHub" title="GitHub">${icon("github")}</a>
    </div>
  </div>
</header>`;
}

function sidebarMarkup(
  currentSlug: string,
  navGroups: NavGroup[],
): string {
  const groups = navGroups
    .map(
      (group) => `<div class="nav-group">
  <p class="nav-group-label">${escapeHtml(group.label)}</p>
  <ul class="nav-list">
    ${group.pages
      .map((page) => {
        const active = page.slug === currentSlug;
        return `<li><a class="nav-link${active ? " active" : ""}" href="${page.route}"${active ? ' aria-current="page"' : ""}>${icon(page.icon)}<span>${escapeHtml(page.navTitle ?? page.title)}</span></a></li>`;
      })
      .join("\n    ")}
  </ul>
</div>`,
    )
    .join("\n");

  return `<aside class="sidebar" id="sidebar" aria-label="Documentation navigation">
  <div class="sidebar-head">
    <a class="sidebar-brand" href="/"><img src="/logo.png" alt="" width="20" height="20" /><span>DevDiff Docs</span></a>
    <button class="icon-button sidebar-close" type="button" data-menu-close aria-label="Close navigation">${icon("xmark")}</button>
  </div>
  <nav class="sidebar-nav" aria-label="Documentation pages">
    ${groups}
  </nav>
  <div class="sidebar-foot">
    <span class="version-pill">${icon("git-branch")}${VERSION_LABEL}</span>
    <a href="${REPO_URL}/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">MIT License</a>
  </div>
</aside>`;
}

function tocMarkup(rendered: RenderedMarkdown): string {
  if (rendered.headings.length === 0) {
    return "";
  }

  const links = rendered.headings
    .map(
      (heading) =>
        `<a class="toc-link toc-depth-${heading.depth}" href="#${heading.id}" data-toc-link="${heading.id}">${escapeHtml(heading.text)}</a>`,
    )
    .join("\n      ");

  return `<aside class="toc" aria-label="On this page">
  <p class="toc-title">On this page</p>
  <nav class="toc-links" aria-label="Table of contents">
      ${links}
  </nav>
</aside>`;
}

function pagerMarkup(
  page: LoadedPage,
  pages: LoadedPage[],
): string {
  const index = pages.findIndex((item) => item.slug === page.slug);
  const previous = index > 0 ? pages[index - 1] : undefined;
  const next = index >= 0 && index < pages.length - 1 ? pages[index + 1] : undefined;

  if (!previous && !next) {
    return "";
  }

  const link = (
    target: LoadedPage | undefined,
    direction: "prev" | "next",
  ): string => {
    if (!target) {
      return "<span></span>";
    }
    const label = direction === "prev" ? "Previous" : "Next";
    const iconMarkup =
      direction === "prev" ? icon("arrow-left") : icon("arrow-right");
    return `<a class="pager-link pager-${direction}" href="${target.route}" rel="${direction}">
      <span class="pager-label">${label}</span>
      <span class="pager-title">${iconMarkup}${escapeHtml(target.navTitle ?? target.title)}</span>
    </a>`;
  };

  return `<nav class="pager" aria-label="Page navigation">
    ${link(previous, "prev")}
    ${link(next, "next")}
  </nav>`;
}

function footerMarkup(year: number): string {
  return `<footer class="site-footer">
  <div class="footer-inner">
    <p>© ${year} DevDiff contributors. Open source under the <a href="${REPO_URL}/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">MIT License</a>. Icons by <a href="https://iconoir.com" target="_blank" rel="noopener noreferrer">Iconoir</a> (MIT).</p>
    <nav class="footer-links" aria-label="Footer">
      <a href="/llms.txt">llms.txt</a>
      <a href="/llms-full.txt">llms-full.txt</a>
      <a href="/ai/">AI access</a>
      <a href="${REPO_URL}/issues" target="_blank" rel="noopener noreferrer">Report an issue</a>
    </nav>
  </div>
</footer>`;
}

function searchMarkup(): string {
  return `<dialog class="search-dialog" id="search-dialog" aria-label="Search documentation">
  <div class="search-panel">
    <div class="search-field">
      ${icon("search")}
      <input id="search-input" type="search" placeholder="Search documentation" aria-label="Search documentation" autocomplete="off" spellcheck="false" />
      <button class="icon-button search-close" type="button" data-search-close aria-label="Close search">${icon("xmark")}</button>
    </div>
    <div class="search-results" id="search-results" role="listbox" aria-label="Search results"></div>
    <div class="search-foot" aria-hidden="true">
      <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
      <span><kbd>Enter</kbd> open</span>
      <span><kbd>Esc</kbd> close</span>
    </div>
  </div>
</dialog>`;
}

function headMarkup(input: {
  title: string;
  description: string;
  canonical: string;
  rawUrl: string;
  siteUrl: string;
  assetTags: string;
  jsonLd: unknown;
  isOverview?: boolean;
}): string {
  const ogImage = absoluteUrl(input.siteUrl, "/og.png");
  return `<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(input.title)}</title>
  <meta name="description" content="${escapeHtml(input.description)}" />
  <meta name="color-scheme" content="light dark" />
  <meta name="theme-color" content="#fbfafd" />
  <meta name="generator" content="DevDiff docs (Vite static build)" />
  <link rel="icon" href="/logo.png" type="image/png" sizes="256x256" />
  <link rel="canonical" href="${escapeHtml(input.canonical)}" />
  <link rel="alternate" type="text/markdown" href="${escapeHtml(input.rawUrl)}" title="Markdown source" />
  <link rel="sitemap" type="application/xml" href="/sitemap.xml" />
  <meta property="og:type" content="${input.isOverview ? "website" : "article"}" />
  <meta property="og:site_name" content="${SITE_NAME}" />
  <meta property="og:title" content="${escapeHtml(input.title)}" />
  <meta property="og:description" content="${escapeHtml(input.description)}" />
  <meta property="og:url" content="${escapeHtml(input.canonical)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="DevDiff — Know exactly what changed." />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(input.title)}" />
  <meta name="twitter:description" content="${escapeHtml(input.description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  ${THEME_SCRIPT}
  ${jsonLdScript(input.jsonLd)}
  ${input.assetTags}
</head>`;
}

function shellMarkup(options: {
  head: string;
  currentSlug: string;
  navGroups: NavGroup[];
  main: string;
  footer: string;
}): string {
  return `<!doctype html>
<html lang="en" data-theme="light">
${options.head}
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  ${topbarMarkup(options.currentSlug)}
  <div class="layout">
    ${sidebarMarkup(options.currentSlug, options.navGroups)}
    <div class="sidebar-backdrop" data-sidebar-close hidden></div>
    <main class="main" id="main">
      ${options.main}
      ${options.footer}
    </main>
  </div>
  ${searchMarkup()}
</body>
</html>
`;
}

function heroMarkup(): string {
  return `<section class="hero" aria-labelledby="hero-title">
  <div class="hero-copy">
    <p class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>${VERSION_LABEL} · Open source · MIT</p>
    <h1 id="hero-title">Know exactly <span class="grad">what changed.</span></h1>
    <p class="hero-lead">DevDiff reads Git changes, records the evidence inside your repository, and turns active change records into reviewable changelog entries. Local-first, deterministic, and open source.</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="/getting-started/">Get started ${icon("arrow-right")}</a>
      <a class="btn btn-secondary" href="/architecture/">Explore the architecture</a>
    </div>
    <div class="quickstart">
      <span class="quickstart-label">${icon("terminal")}Quick start</span>
      <code>pnpm install &amp;&amp; pnpm build</code>
      <button class="copy-inline" type="button" data-copy-text="pnpm install &amp;&amp; pnpm build" aria-label="Copy quick start command">
        ${icon("copy", "copy-icon")}${icon("check", "check-icon")}<span class="copy-label">Copy</span><span class="copied-label">Copied</span>
      </button>
    </div>
    <ul class="hero-facts">
      <li>${icon("shield-check")}Local by default</li>
      <li>${icon("git-branch")}Git input</li>
      <li>${icon("cube")}No AI required</li>
      <li>${icon("code")}MIT licensed</li>
    </ul>
  </div>
  <div class="hero-preview">
    <div class="preview-window">
      <div class="preview-head">
        <div class="window-dots" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="preview-tabs" role="tablist" aria-label="Example DevDiff output">
          <button class="preview-tab" type="button" role="tab" id="tab-cli" aria-controls="panel-cli" aria-selected="true" data-preview-tab="cli">${icon("terminal")}CLI output</button>
          <button class="preview-tab" type="button" role="tab" id="tab-record" aria-controls="panel-record" aria-selected="false" tabindex="-1" data-preview-tab="record">${icon("page-edit")}Change record</button>
        </div>
      </div>
      <div class="preview-body">
        <div class="preview-panel" role="tabpanel" id="panel-cli" aria-labelledby="tab-cli" data-preview-panel="cli">
<pre class="terminal-pre" tabindex="0"><code><span class="t-prompt">$</span> <span class="t-cmd">node apps/cli/dist/index.js generate</span>

<span class="t-heading"># Changelog</span>

<span class="t-heading">### Added</span>

<span class="t-text">- Added src/feature.ts</span>

<span class="t-muted">Version bump: minor (A feature change was recorded.)</span>
<span class="t-muted">State: 1 record(s) added, 0 duplicate(s).</span></code></pre>
        </div>
        <div class="preview-panel" role="tabpanel" id="panel-record" aria-labelledby="tab-record" data-preview-panel="record" hidden>
<pre class="terminal-pre" tabindex="0"><code>{
  <span class="t-key">"schemaVersion"</span>: <span class="t-num">1</span>,
  <span class="t-key">"id"</span>: <span class="t-str">"git:sha256:9f2c…:src/feature.ts"</span>,
  <span class="t-key">"source"</span>: { <span class="t-key">"kind"</span>: <span class="t-str">"git"</span>, <span class="t-key">"id"</span>: <span class="t-str">"git"</span> },
  <span class="t-key">"contentHash"</span>: <span class="t-str">"sha256:9f2c…"</span>,
  <span class="t-key">"lifecycle"</span>: <span class="t-str">"captured"</span>,
  <span class="t-key">"evidence"</span>: [{
    <span class="t-key">"kind"</span>: <span class="t-str">"metadata"</span>,
    <span class="t-key">"source"</span>: <span class="t-str">"git"</span>,
    <span class="t-key">"data"</span>: { <span class="t-key">"path"</span>: <span class="t-str">"src/feature.ts"</span>, <span class="t-key">"status"</span>: <span class="t-str">"A"</span> }
  }],
  <span class="t-key">"classification"</span>: {
    <span class="t-key">"kind"</span>: <span class="t-str">"feature"</span>,
    <span class="t-key">"significance"</span>: <span class="t-str">"low"</span>
  },
  <span class="t-key">"summary"</span>: <span class="t-str">"Added src/feature.ts"</span>
}</code></pre>
        </div>
      </div>
      <div class="preview-foot">
        <span>${icon("shield-check")}No network calls</span>
        <span>${icon("database")}Stored in <code>.devdiff/</code></span>
      </div>
    </div>
  </div>
</section>`;
}

function featureGridMarkup(): string {
  const features = [
    {
      icon: "git-compare",
      step: "01",
      title: "Read the diff",
      body: "Analyze staged, working-tree, or revision-range changes from Git.",
    },
    {
      icon: "archive",
      step: "02",
      title: "Keep the evidence",
      body: "Append structured change records with content hashes to .devdiff/history/changes.jsonl.",
    },
    {
      icon: "page-star",
      step: "03",
      title: "Review the changelog",
      body: "Generate categorized entries with a SemVer suggestion before you write a release.",
    },
  ];

  return `<section class="feature-grid" aria-label="How DevDiff works">
  ${features
    .map(
      (feature) => `<article class="feature-card">
    <div class="feature-top"><span class="feature-icon">${icon(feature.icon)}</span><span class="feature-step">${feature.step}</span></div>
    <h2>${feature.title}</h2>
    <p>${feature.body}</p>
  </article>`,
    )
    .join("\n  ")}
</section>`;
}

export function renderOverviewPage(input: PageTemplateInput): string {
  const canonical = absoluteUrl(input.siteUrl, input.page.route);
  const rawUrl = absoluteUrl(input.siteUrl, input.page.rawPath);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${input.siteUrl}/#website`,
        name: "DevDiff Docs",
        url: input.siteUrl,
        description: input.page.description,
        inLanguage: "en",
      },
      {
        "@type": "SoftwareApplication",
        name: "DevDiff",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Windows, macOS, Linux",
        softwareVersion: VERSION_LABEL,
        license: "https://opensource.org/license/mit",
        isAccessibleForFree: true,
        codeRepository: REPO_URL,
        url: input.siteUrl,
        description: input.page.description,
      },
    ],
  };

  const head = headMarkup({
    title: "DevDiff — Change history with evidence",
    description: input.page.description,
    canonical,
    rawUrl,
    siteUrl: input.siteUrl,
    assetTags: input.assetTags,
    jsonLd,
    isOverview: true,
  });

  const main = `<div class="overview-container">
    ${heroMarkup()}
    ${featureGridMarkup()}
    <article class="prose overview-prose">
      ${input.rendered.html}
    </article>
  </div>`;

  return shellMarkup({
    head,
    currentSlug: "overview",
    navGroups: input.navGroups,
    main,
    footer: footerMarkup(input.year),
  });
}

export function renderDocPage(input: PageTemplateInput): string {
  const { page, rendered } = input;
  const canonical = absoluteUrl(input.siteUrl, page.route);
  const rawUrl = absoluteUrl(input.siteUrl, page.rawPath);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: page.title,
    description: page.description,
    url: canonical,
    mainEntityOfPage: canonical,
    inLanguage: "en",
    isPartOf: {
      "@type": "WebSite",
      name: "DevDiff Docs",
      url: input.siteUrl,
    },
    publisher: {
      "@type": "Organization",
      name: "DevDiff contributors",
      url: REPO_URL,
    },
    license: "https://opensource.org/license/mit",
  };

  const head = headMarkup({
    title: `${page.title} · DevDiff Docs`,
    description: page.description,
    canonical,
    rawUrl,
    siteUrl: input.siteUrl,
    assetTags: input.assetTags,
    jsonLd,
  });

  const main = `<div class="doc-container${rendered.headings.length > 0 ? " has-toc" : ""}">
    <article class="prose doc-article">
      <header class="doc-header">
        <p class="doc-breadcrumb"><a href="/">Docs</a><span aria-hidden="true">/</span><span>${escapeHtml(page.group)}</span></p>
        <h1>${escapeHtml(page.title)}</h1>
        <p class="doc-description">${escapeHtml(page.description)}</p>
        <div class="doc-actions">
          <button class="chip-button" type="button" data-copy-page data-raw="${page.rawPath}" aria-label="Copy this page as Markdown">
            ${icon("copy", "copy-icon")}${icon("check", "check-icon")}<span class="copy-label">Copy page</span><span class="copied-label">Copied</span>
          </button>
          <a class="chip-button" href="${page.rawPath}">${icon("page")}Markdown</a>
          <a class="chip-button" href="${page.editUrl}" target="_blank" rel="noopener noreferrer">${icon("edit-pencil")}Edit on GitHub</a>
        </div>
      </header>
      ${rendered.html}
      ${pagerMarkup(page, input.pages)}
    </article>
    ${tocMarkup(rendered)}
  </div>`;

  return shellMarkup({
    head,
    currentSlug: page.slug,
    navGroups: input.navGroups,
    main,
    footer: footerMarkup(input.year),
  });
}

export function renderNotFoundPage(input: {
  siteUrl: string;
  assetTags: string;
  navGroups: NavGroup[];
  year: number;
}): string {
  const head = headMarkup({
    title: "Page not found · DevDiff Docs",
    description: "The requested page does not exist in the DevDiff documentation.",
    canonical: absoluteUrl(input.siteUrl, "/404.html"),
    rawUrl: absoluteUrl(input.siteUrl, "/llms.txt"),
    siteUrl: input.siteUrl,
    assetTags: input.assetTags,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Page not found",
      url: `${input.siteUrl}/404.html`,
    },
  }).replace(
    "<head>",
    '<head>\n  <meta name="robots" content="noindex" />',
  );

  const main = `<div class="not-found">
    <p class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>404</p>
    <h1>Page not found</h1>
    <p class="hero-lead">The page you requested does not exist. Search the documentation or start from the overview.</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="/">Go to overview ${icon("arrow-right")}</a>
      <button class="btn btn-secondary" type="button" data-search-open>${icon("search")}Search docs</button>
    </div>
  </div>`;

  return shellMarkup({
    head,
    currentSlug: "",
    navGroups: input.navGroups,
    main,
    footer: footerMarkup(input.year),
  });
}
