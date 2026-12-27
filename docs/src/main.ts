import { marked } from "marked";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import plaintext from "highlight.js/lib/languages/plaintext";
import "./styles.css";
import changelogMarkdown from "../../CHANGELOG.md?raw";

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("sh", bash);
hljs.registerLanguage("json", json);
hljs.registerLanguage("text", plaintext);

type Page = {
  title: string;
  description: string;
  markdown: string;
};

const markdownPages = import.meta.glob("../pages/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;

const pages: Page[] = [
  {
    title: "Overview",
    description: "Start here",
    markdown: markdownPages["../pages/overview.md"],
  },
  {
    title: "Getting started",
    description: "Install and run DevDiff",
    markdown: markdownPages["../pages/getting-started.md"],
  },
  {
    title: "VS Code",
    description: "Extension setup and workflow",
    markdown: markdownPages["../pages/vscode.md"],
  },
  {
    title: "MCP",
    description: "Connect an MCP client",
    markdown: markdownPages["../pages/mcp.md"],
  },
  {
    title: "Architecture",
    description: "Core boundaries",
    markdown: markdownPages["../pages/architecture.md"],
  },
  {
    title: "CLI",
    description: "Commands and output",
    markdown: markdownPages["../pages/cli.md"],
  },
  {
    title: "Project state",
    description: ".devdiff and recovery",
    markdown: markdownPages["../pages/project-state.md"],
  },
  {
    title: "Plugins",
    description: "Capabilities and permissions",
    markdown: markdownPages["../pages/plugins.md"],
  },
  {
    title: "Writing",
    description: "Documentation and changelogs",
    markdown: markdownPages["../pages/writing.md"],
  },
  {
    title: "Troubleshooting",
    description: "Common setup and runtime errors",
    markdown: markdownPages["../pages/troubleshooting.md"],
  },
  {
    title: "Changelog",
    description: "Version 2 changes",
    markdown: changelogMarkdown,
  },
];

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("Documentation mount point is missing.");
}

type ThemePreference = "system" | "light" | "dark";

const themePreferenceKey = "devdiff-theme";
const systemColorScheme = window.matchMedia("(prefers-color-scheme: dark)");
const savedTheme = window.localStorage.getItem(themePreferenceKey);
let themePreference: ThemePreference =
  savedTheme === "light" || savedTheme === "dark" ? savedTheme : "system";

function applyTheme(): void {
  const isDark =
    themePreference === "dark" ||
    (themePreference === "system" && systemColorScheme.matches);
  const theme = isDark ? "dark" : "light";

  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document
    .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    ?.setAttribute("content", isDark ? "#100d16" : "#f7f5fa");

  const themeToggle = app?.querySelector<HTMLButtonElement>(".theme-toggle");
  themeToggle?.setAttribute(
    "aria-label",
    `Switch to ${isDark ? "light" : "dark"} theme`,
  );
  themeToggle?.setAttribute(
    "title",
    `Switch to ${isDark ? "light" : "dark"} theme`,
  );
}

systemColorScheme.addEventListener("change", () => {
  if (themePreference === "system") {
    applyTheme();
  }
});

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function pageId(index: number): string {
  return (
    pages[index]?.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") ?? "overview"
  );
}

function currentIndex(): number {
  const hash = window.location.hash.slice(1);
  const index = pages.findIndex((page) => pageId(pages.indexOf(page)) === hash);
  return index >= 0 ? index : 0;
}

function renderMarkdown(markdown: string): string {
  const html = marked.parse(markdown, { async: false });
  const template = document.createElement("div");
  template.innerHTML = html;

  template.querySelectorAll<HTMLPreElement>("pre").forEach((pre) => {
    const code = pre.querySelector<HTMLElement>("code");
    const languageClass = Array.from(code?.classList ?? []).find((className) =>
      className.startsWith("language-"),
    );
    const language = languageClass?.slice("language-".length) ?? "text";
    pre.dataset.language = language;

    if (code && language !== "text") {
      hljs.highlightElement(code);
    }
  });

  template.querySelectorAll("h2, h3").forEach((heading) => {
    const text = heading.textContent?.trim() ?? "";
    heading.id = slugify(text);
  });

  template.querySelectorAll('a[href^="http"]').forEach((anchor) => {
    anchor.setAttribute("target", "_blank");
    anchor.setAttribute("rel", "noreferrer");
  });

  template.querySelectorAll("pre").forEach((pre) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy-code";
    button.setAttribute("aria-label", "Copy code");
    button.textContent = "Copy";
    button.addEventListener("click", async () => {
      const code =
        pre.querySelector("code")?.textContent ?? pre.textContent ?? "";
      await navigator.clipboard.writeText(code);
      button.textContent = "Copied";
      window.setTimeout(() => {
        button.textContent = "Copy";
      }, 1600);
    });
    pre.append(button);
  });

  return template.innerHTML;
}

function overviewMarkup(markdown: string): string {
  const html = renderMarkdown(markdown);
  const template = document.createElement("div");
  template.innerHTML = html;
  template.querySelector("h1")?.remove();
  template.querySelector("p")?.remove();

  return `
    <section class="overview-hero">
      <div class="hero-copy">
        <div class="hero-kicker"><span></span> Git-based change history</div>
        <h1>Change history, with evidence.</h1>
        <p>Track code changes, inspect the evidence, and turn completed work into a reviewable changelog.</p>
        <div class="hero-actions">
          <a class="button primary" href="#getting-started">Get started <span aria-hidden="true">→</span></a>
          <a class="button secondary" href="#cli">Explore the CLI</a>
        </div>
        <div class="hero-meta">
          <span>Local by default</span>
          <span>Git input</span>
          <span>Human-reviewed output</span>
        </div>
      </div>
      <div class="hero-visual" aria-label="DevDiff V2 layered logo">
        <div class="hero-visual-grid" aria-hidden="true"></div>
        <div class="glass-slab glass-slab-back" aria-hidden="true"></div>
        <div class="glass-slab glass-slab-front" aria-hidden="true"></div>
        <div class="hero-logo-plate">
          <div class="plate-label"><span>DEVDIFF</span><span>V2 / 01</span></div>
          <img src="/devdiff-v2.svg" alt="DevDiff version 2 logo" />
          <div class="plate-caption"><span></span> Change history for Git</div>
        </div>
        <div class="glass-callout glass-callout-top">
          <span class="callout-index">01</span>
          <span>Git changes</span>
        </div>
        <div class="glass-callout glass-callout-bottom">
          <span class="callout-index">02</span>
          <span>Evidence → changelog</span>
        </div>
      </div>
    </section>

    <section class="feature-grid" aria-label="DevDiff workflow">
      <article>
        <div class="feature-index">01 <span>INPUT</span></div>
        <h2>Read the diff</h2>
        <p>Analyze staged, working-tree, or revision-range changes from Git.</p>
      </article>
      <article>
        <div class="feature-index">02 <span>RECORD</span></div>
        <h2>Keep the evidence</h2>
        <p>Store structured change records that can be reviewed and validated.</p>
      </article>
      <article>
        <div class="feature-index">03 <span>OUTPUT</span></div>
        <h2>Review the changelog</h2>
        <p>Generate entries from active records before writing or sharing them.</p>
      </article>
    </section>

    <article class="document overview-document">${template.innerHTML}</article>
  `;
}

function tableOfContents(markdown: string): string {
  const template = document.createElement("div");
  template.innerHTML = marked.parse(markdown, { async: false });
  const headings = Array.from(template.querySelectorAll("h2, h3"));

  if (headings.length === 0) {
    return "";
  }

  return `
    <aside class="toc" aria-label="On this page">
      <div class="toc-heading">On this page</div>
      ${headings
        .map((heading) => {
          const text = heading.textContent?.trim() ?? "";
          return `<a class="${heading.tagName.toLowerCase()}" href="#${slugify(text)}">${text}</a>`;
        })
        .join("")}
    </aside>
  `;
}

function searchMarkup(): string {
  return `
    <div class="search-dialog" role="dialog" aria-modal="true" aria-label="Search documentation">
      <div class="search-panel">
        <div class="search-input-row">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 21-4.35-4.35m1.35-5.15a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z"/></svg>
          <input type="search" placeholder="Search documentation" aria-label="Search documentation" autocomplete="off" />
          <kbd>Esc</kbd>
        </div>
        <div class="search-results">
          ${pages
            .map(
              (item, itemIndex) => `
                <a href="#${pageId(itemIndex)}" data-search="${`${item.title} ${item.description}`.toLowerCase()}">
                  <span>${item.title}</span>
                  <small>${item.description}</small>
                </a>
              `,
            )
            .join("")}
        </div>
      </div>
    </div>
  `;
}

function render(): void {
  const index = currentIndex();
  const page = pages[index];

  app!.innerHTML = `
    <header class="topbar">
      <div class="topbar-inner">
        <button class="menu-button" type="button" aria-label="Open navigation" aria-expanded="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        <a class="brand" href="#overview" aria-label="DevDiff documentation home">
          <img class="brand-mark" src="/devdiff-hero.svg" alt="" />
          <span>DevDiff</span>
        </a>
        <nav class="topnav" aria-label="Primary navigation">
          <a class="${["Overview", "VS Code", "MCP", "Writing", "Troubleshooting", "Changelog"].includes(page.title) ? "active" : ""}" href="#overview">Docs</a>
          <a class="${page.title === "Architecture" ? "active" : ""}" href="#architecture">Architecture</a>
          <a class="${page.title === "CLI" ? "active" : ""}" href="#cli">CLI</a>
        </nav>
        <div class="topbar-actions">
          <button class="search-button" type="button" aria-label="Search documentation">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 21-4.35-4.35m1.35-5.15a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z"/></svg>
            <span>Search</span>
            <kbd>⌘ K</kbd>
          </button>
          <button class="theme-toggle" type="button" aria-label="Switch theme" title="Switch theme">
            <svg class="theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
            <svg class="theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"/></svg>
          </button>
          <a class="github-link" href="https://github.com/EldrexDelosReyesBula/devdiff" target="_blank" rel="noreferrer">GitHub</a>
          <span class="version-label">v2 alpha</span>
        </div>
      </div>
    </header>

    <div class="workspace">
      <aside class="sidebar">
        <div class="sidebar-heading">Documentation</div>
        <nav class="nav-list" aria-label="Documentation pages">
          ${pages
            .map(
              (item, itemIndex) => `
                <a class="nav-link ${itemIndex === index ? "active" : ""}" href="#${pageId(itemIndex)}">
                  <span>${item.title}</span>
                  <small>${item.description}</small>
                </a>
              `,
            )
            .join("")}
        </nav>
      </aside>

      <main class="content ${index === 0 ? "overview-content" : ""}">
        ${
          index === 0
            ? overviewMarkup(page.markdown)
            : `
              <div class="page-layout">
                <article class="document">${renderMarkdown(page.markdown)}</article>
                ${tableOfContents(page.markdown)}
              </div>
            `
        }
      </main>
    </div>

    <button class="backdrop" type="button" aria-label="Close navigation"></button>
    ${searchMarkup()}
  `;

  const menuButton = app!.querySelector<HTMLButtonElement>(".menu-button");
  const backdrop = app!.querySelector<HTMLButtonElement>(".backdrop");
  const sidebar = app!.querySelector<HTMLElement>(".sidebar");
  const searchDialog = app!.querySelector<HTMLElement>(".search-dialog");
  const searchButton = app!.querySelector<HTMLButtonElement>(".search-button");
  const themeToggle = app!.querySelector<HTMLButtonElement>(".theme-toggle");
  const searchShortcut = app!.querySelector<HTMLElement>(".search-button kbd");
  const searchInput = app!.querySelector<HTMLInputElement>(
    ".search-input-row input",
  );

  if (searchShortcut) {
    searchShortcut.textContent = navigator.platform.includes("Mac")
      ? "⌘ K"
      : "Ctrl K";
  }

  const closeMenu = () => {
    sidebar?.classList.remove("open");
    backdrop?.classList.remove("visible");
    menuButton?.setAttribute("aria-expanded", "false");
  };

  menuButton?.addEventListener("click", () => {
    const open = !sidebar?.classList.contains("open");
    sidebar?.classList.toggle("open", open);
    backdrop?.classList.toggle("visible", open);
    menuButton.setAttribute("aria-expanded", String(open));
  });
  backdrop?.addEventListener("click", closeMenu);
  themeToggle?.addEventListener("click", () => {
    themePreference =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    window.localStorage.setItem(themePreferenceKey, themePreference);
    applyTheme();
  });

  app!.querySelectorAll<HTMLAnchorElement>(".nav-link").forEach((anchor) => {
    anchor.addEventListener("click", closeMenu);
  });

  const openSearch = () => {
    searchDialog?.classList.add("open");
    window.setTimeout(() => searchInput?.focus(), 0);
  };
  const closeSearch = () => {
    searchDialog?.classList.remove("open");
  };

  searchButton?.addEventListener("click", openSearch);
  searchDialog?.addEventListener("click", (event) => {
    if (event.target === searchDialog) {
      closeSearch();
    }
  });
  searchInput?.addEventListener("input", () => {
    const query = searchInput.value.trim().toLowerCase();
    app!
      .querySelectorAll<HTMLAnchorElement>(".search-results a")
      .forEach((result) => {
        result.hidden =
          query.length > 0 && !result.dataset.search?.includes(query);
      });
  });
  app!
    .querySelectorAll<HTMLAnchorElement>(".search-results a")
    .forEach((result) => {
      result.addEventListener("click", closeSearch);
    });
  window.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch();
    }
    if (event.key === "Escape") {
      closeSearch();
      closeMenu();
    }
  });

  document.title = `${page.title} - DevDiff Documentation`;
  window.scrollTo({ top: 0, behavior: "auto" });
  applyTheme();
}

window.addEventListener("hashchange", render);
render();
