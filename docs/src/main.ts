import { marked } from "marked";
import "./styles.css";
import changelogMarkdown from "../../CHANGELOG.md?raw";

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
        <div class="hero-kicker"><span></span> v2 development</div>
        <h1>Know exactly what changed.</h1>
        <p>DevDiff turns code changes into traceable change history and clear changelogs.</p>
        <div class="hero-actions">
          <a class="button primary" href="#getting-started">Get started <span aria-hidden="true">→</span></a>
          <a class="button secondary" href="#architecture">Read the architecture</a>
        </div>
      </div>
      <div class="hero-terminal" aria-label="DevDiff CLI example">
        <div class="terminal-bar">
          <div class="terminal-dots" aria-hidden="true"><span></span><span></span><span></span></div>
          <span>Terminal</span>
        </div>
        <div class="terminal-body">
          <div><span class="terminal-prompt">$</span> devdiff analyze</div>
          <div class="terminal-success">3 changes analyzed</div>
          <div><span class="terminal-prompt">$</span> devdiff generate</div>
          <div class="terminal-output"><span>Added</span> workspace export</div>
          <div class="terminal-output"><span>Fixed</span> session restoration</div>
        </div>
      </div>
    </section>

    <section class="feature-grid" aria-label="Core capabilities">
      <article>
        <div class="feature-index">01</div>
        <h2>Change memory</h2>
        <p>Preserve development activity, evidence, and relationships across sessions.</p>
      </article>
      <article>
        <div class="feature-index">02</div>
        <h2>Portable state</h2>
        <p>Keep project context in Git without sharing credentials or local cache.</p>
      </article>
      <article>
        <div class="feature-index">03</div>
        <h2>Clear output</h2>
        <p>Generate traceable changelogs and release suggestions from confirmed evidence.</p>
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
  const searchInput = app!.querySelector<HTMLInputElement>(
    ".search-input-row input",
  );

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
}

window.addEventListener("hashchange", render);
render();
