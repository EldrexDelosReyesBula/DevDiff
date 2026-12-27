import "./styles.css";

const root = document.documentElement;
const THEME_KEY = "devdiff-theme";

/* -------------------------------------------------------------------------- */
/* Theme                                                                      */
/* -------------------------------------------------------------------------- */

const themeMeta = document.querySelector<HTMLMetaElement>(
  'meta[name="theme-color"]',
);
const themeToggle = document.querySelector<HTMLButtonElement>(
  "[data-theme-toggle]",
);
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function readSavedTheme(): "light" | "dark" | null {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

function applyTheme(theme?: "light" | "dark"): void {
  const next =
    theme ?? readSavedTheme() ?? (systemDark.matches ? "dark" : "light");
  root.dataset.theme = next;
  root.style.colorScheme = next;
  const label = `Switch to ${next === "dark" ? "light" : "dark"} theme`;
  themeToggle?.setAttribute("aria-label", label);
  themeToggle?.setAttribute("title", label);
  themeMeta?.setAttribute("content", next === "dark" ? "#0d0c12" : "#fbfafd");
}

applyTheme();

themeToggle?.addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  try {
    window.localStorage.setItem(THEME_KEY, next);
  } catch {
    // Theme preference is optional. Ignore storage failures.
  }
  applyTheme(next);
});

systemDark.addEventListener("change", () => {
  if (!readSavedTheme()) {
    applyTheme();
  }
});

/* -------------------------------------------------------------------------- */
/* Mobile navigation                                                          */
/* -------------------------------------------------------------------------- */

const sidebar = document.getElementById("sidebar");
const menuBackdrop = document.querySelector<HTMLElement>("[data-sidebar-close]");
const menuToggle = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
const menuClose = document.querySelector<HTMLButtonElement>("[data-menu-close]");

function setMenu(open: boolean): void {
  sidebar?.classList.toggle("open", open);
  if (menuBackdrop) {
    menuBackdrop.hidden = !open;
  }
  menuToggle?.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("nav-open", open);
  if (open) {
    menuClose?.focus();
  } else if (menuClose && document.activeElement === menuClose) {
    menuToggle?.focus();
  }
}

menuToggle?.addEventListener("click", () => {
  setMenu(!sidebar?.classList.contains("open"));
});
menuClose?.addEventListener("click", () => setMenu(false));
menuBackdrop?.addEventListener("click", () => setMenu(false));

/* -------------------------------------------------------------------------- */
/* Search                                                                     */
/* -------------------------------------------------------------------------- */

interface SearchSection {
  id: string;
  heading: string;
  text: string;
}

interface SearchDoc {
  slug: string;
  title: string;
  description: string;
  url: string;
  sections: SearchSection[];
}

interface SearchResult {
  doc: SearchDoc;
  section: SearchSection | null;
  score: number;
}

const searchDialog = document.getElementById(
  "search-dialog",
) as HTMLDialogElement | null;
const searchInput = document.getElementById(
  "search-input",
) as HTMLInputElement | null;
const searchResults = document.getElementById("search-results");
const searchKbd = document.querySelector<HTMLElement>("[data-search-kbd]");
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
if (searchKbd) {
  searchKbd.textContent = isMac ? "⌘ K" : "Ctrl K";
}

let searchDocs: SearchDoc[] | null = null;
let searchLoading: Promise<void> | null = null;
let searchResultsData: SearchResult[] = [];
let activeResult = -1;
let lastFocused: HTMLElement | null = null;

function loadSearchIndex(): Promise<void> {
  if (searchDocs) {
    return Promise.resolve();
  }
  searchLoading ??= fetch("/search-index.json")
    .then((response) => (response.ok ? response.json() : []))
    .then((data: SearchDoc[]) => {
      searchDocs = Array.isArray(data) ? data : [];
    })
    .catch(() => {
      searchDocs = [];
    });
  return searchLoading;
}

function appendHighlighted(
  element: HTMLElement,
  text: string,
  tokens: string[],
): void {
  if (tokens.length === 0) {
    element.textContent = text;
    return;
  }

  const escaped = tokens
    .filter(Boolean)
    .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (escaped.length === 0) {
    element.textContent = text;
    return;
  }

  const pattern = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(pattern);
  for (const part of parts) {
    if (!part) {
      continue;
    }
    if (tokens.some((token) => token.toLowerCase() === part.toLowerCase())) {
      const mark = document.createElement("mark");
      mark.textContent = part;
      element.append(mark);
    } else {
      element.append(document.createTextNode(part));
    }
  }
}

function makeSnippet(text: string, tokens: string[]): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) {
    return "";
  }
  const lower = clean.toLowerCase();
  const index = tokens
    .map((token) => lower.indexOf(token.toLowerCase()))
    .filter((position) => position >= 0)
    .sort((a, b) => a - b)[0];
  if (index === undefined) {
    return clean.length > 170 ? `${clean.slice(0, 170).trimEnd()}…` : clean;
  }
  const start = Math.max(0, index - 60);
  const end = Math.min(clean.length, start + 190);
  return `${start > 0 ? "…" : ""}${clean.slice(start, end).trim()}${end < clean.length ? "…" : ""}`;
}

function runSearch(query: string): void {
  if (!searchResults) {
    return;
  }

  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

  searchResults.replaceChildren();
  activeResult = searchResultsData.length > 0 ? 0 : -1;

  if (!searchDocs) {
    const loading = document.createElement("p");
    loading.className = "search-empty";
    loading.textContent = "Loading search index…";
    searchResults.append(loading);
    return;
  }

  if (tokens.length === 0) {
    searchResultsData = searchDocs.map((doc) => ({
      doc,
      section: null,
      score: 0,
    }));
  } else {
    const results: SearchResult[] = [];
    for (const doc of searchDocs) {
      const title = doc.title.toLowerCase();
      const description = doc.description.toLowerCase();
      let best: SearchResult | null = null;

      for (const section of doc.sections) {
        const heading = section.heading.toLowerCase();
        const body = section.text.toLowerCase();
        const haystack = `${title} ${description} ${heading} ${body}`;
        if (!tokens.every((token) => haystack.includes(token))) {
          continue;
        }

        let score = 0;
        let occurrences = 0;
        for (const token of tokens) {
          if (title.includes(token)) score += 12;
          if (heading.includes(token)) score += 8;
          if (description.includes(token)) score += 4;
          const first = body.indexOf(token);
          if (first >= 0) {
            score += 2;
            let position = first;
            while (position >= 0 && occurrences < 24) {
              occurrences += 1;
              position = body.indexOf(token, position + token.length);
            }
          }
        }
        score += Math.min(occurrences, 6);

        if (!best || score > best.score) {
          best = { doc, section, score };
        }
      }

      if (best) {
        results.push(best);
      }
    }
    searchResultsData = results.sort((a, b) => b.score - a.score).slice(0, 18);
  }

  if (searchResultsData.length === 0) {
    const empty = document.createElement("p");
    empty.className = "search-empty";
    const strong = document.createElement("strong");
    strong.textContent = `No results for “${query.trim()}”`;
    const hint = document.createElement("span");
    hint.textContent = "Try a command name, a file, or a concept such as “changelog” or “state”.";
    empty.append(strong, hint);
    searchResults.append(empty);
    return;
  }

  const list = document.createElement("div");
  list.className = "search-list";
  searchResults.append(list);

  searchResultsData.forEach((result, index) => {
    const section: SearchSection | null =
      result.section ??
      result.doc.sections[0] ?? {
        id: "",
        heading: "",
        text: result.doc.description,
      };
    const href = `${result.doc.url}${section.id && tokens.length > 0 ? `#${section.id}` : ""}`;

    const anchor = document.createElement("a");
    anchor.className = "search-result";
    anchor.href = href;
    anchor.setAttribute("role", "option");
    anchor.dataset.index = String(index);
    anchor.setAttribute(
      "aria-selected",
      index === activeResult ? "true" : "false",
    );
    if (index === activeResult) {
      anchor.classList.add("active");
    }

    const top = document.createElement("span");
    top.className = "search-result-top";
    const title = document.createElement("span");
    title.className = "search-result-title";
    appendHighlighted(title, result.doc.title, tokens);
    top.append(title);

    if (result.section && tokens.length > 0 && result.section.heading) {
      const heading = document.createElement("span");
      heading.className = "search-result-heading";
      appendHighlighted(heading, result.section.heading, tokens);
      top.append(heading);
    }

    const snippet = document.createElement("span");
    snippet.className = "search-result-snippet";
    const text =
      tokens.length > 0
        ? makeSnippet(section.text || result.doc.description, tokens)
        : result.doc.description;
    appendHighlighted(snippet, text, tokens);

    anchor.append(top, snippet);
    anchor.addEventListener("click", () => {
      searchDialog?.close();
    });
    list.append(anchor);
  });
}

function setActiveResult(index: number): void {
  const items = searchResults?.querySelectorAll<HTMLAnchorElement>(".search-result");
  if (!items || items.length === 0) {
    activeResult = -1;
    return;
  }
  activeResult = (index + items.length) % items.length;
  items.forEach((item, itemIndex) => {
    const active = itemIndex === activeResult;
    item.classList.toggle("active", active);
    item.setAttribute("aria-selected", active ? "true" : "false");
    if (active) {
      item.scrollIntoView({ block: "nearest" });
    }
  });
}

function openSearch(): void {
  if (!searchDialog) {
    return;
  }
  lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!searchDialog.open) {
    searchDialog.showModal();
  }
  if (searchInput) {
    searchInput.value = "";
    searchInput.focus();
  }
  void loadSearchIndex().then(() => {
    if (searchInput && searchDialog.open) {
      runSearch(searchInput.value);
    }
  });
}

function closeSearch(): void {
  if (searchDialog?.open) {
    searchDialog.close();
  }
}

document.querySelectorAll<HTMLElement>("[data-search-open]").forEach((button) => {
  button.addEventListener("click", openSearch);
  button.addEventListener("pointerenter", () => void loadSearchIndex(), { once: true });
  button.addEventListener("focus", () => void loadSearchIndex(), { once: true });
});
document
  .querySelectorAll<HTMLElement>("[data-search-close]")
  .forEach((button) => button.addEventListener("click", closeSearch));

searchDialog?.addEventListener("click", (event) => {
  if (event.target === searchDialog) {
    closeSearch();
  }
});
searchDialog?.addEventListener("close", () => {
  lastFocused?.focus();
});
searchInput?.addEventListener("input", () => {
  runSearch(searchInput.value);
});
searchInput?.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    setActiveResult(activeResult + 1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    setActiveResult(activeResult - 1);
  } else if (event.key === "Enter" && activeResult >= 0) {
    const anchor = searchResults?.querySelectorAll<HTMLAnchorElement>(".search-result")[
      activeResult
    ];
    if (anchor) {
      event.preventDefault();
      anchor.click();
    }
  }
});

window.addEventListener("keydown", (event) => {
  const target = event.target as HTMLElement | null;
  const isTyping =
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target?.isContentEditable === true;

  if (
    (event.metaKey || event.ctrlKey) &&
    event.key.toLowerCase() === "k"
  ) {
    event.preventDefault();
    if (searchDialog?.open) {
      closeSearch();
    } else {
      openSearch();
    }
    return;
  }

  if (event.key === "/" && !isTyping && !searchDialog?.open) {
    event.preventDefault();
    openSearch();
    return;
  }

  if (event.key === "Escape" && sidebar?.classList.contains("open")) {
    setMenu(false);
  }
});

/* -------------------------------------------------------------------------- */
/* Copy buttons                                                               */
/* -------------------------------------------------------------------------- */

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    textarea.remove();
    return copied;
  }
}

function flashCopied(button: HTMLElement): void {
  button.classList.add("copied");
  window.setTimeout(() => button.classList.remove("copied"), 1600);
}

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement | null;
  if (!target) {
    return;
  }

  const codeButton = target.closest<HTMLButtonElement>("[data-copy-code]");
  if (codeButton) {
    const code = codeButton
      .closest(".code-block")
      ?.querySelector("pre code")?.textContent;
    if (code !== undefined && code !== null) {
      void copyText(code).then((ok) => {
        if (ok) flashCopied(codeButton);
      });
    }
    return;
  }

  const textButton = target.closest<HTMLButtonElement>("[data-copy-text]");
  if (textButton) {
    const text = textButton.getAttribute("data-copy-text") ?? "";
    void copyText(text).then((ok) => {
      if (ok) flashCopied(textButton);
    });
    return;
  }

  const pageButton = target.closest<HTMLButtonElement>("[data-copy-page]");
  if (pageButton) {
    const raw = pageButton.getAttribute("data-raw") ?? "";
    void fetch(raw)
      .then((response) => (response.ok ? response.text() : Promise.reject(new Error("missing"))))
      .then((text) => copyText(text))
      .then((ok) => {
        if (ok) flashCopied(pageButton);
      })
      .catch(() => undefined);
  }
});

/* -------------------------------------------------------------------------- */
/* Preview tabs (overview hero)                                               */
/* -------------------------------------------------------------------------- */

const previewTabs = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-preview-tab]"),
);

function activatePreviewTab(name: string, focus = false): void {
  previewTabs.forEach((tab) => {
    const selected = tab.dataset.previewTab === name;
    tab.setAttribute("aria-selected", selected ? "true" : "false");
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) {
      tab.focus();
    }
  });
  document
    .querySelectorAll<HTMLElement>("[data-preview-panel]")
    .forEach((panel) => {
      panel.hidden = panel.dataset.previewPanel !== name;
    });
}

previewTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => {
    activatePreviewTab(tab.dataset.previewTab ?? "cli");
  });
  tab.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const next = previewTabs[(index + direction + previewTabs.length) % previewTabs.length];
      activatePreviewTab(next.dataset.previewTab ?? "cli", true);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const next = event.key === "Home" ? previewTabs[0] : previewTabs[previewTabs.length - 1];
      activatePreviewTab(next.dataset.previewTab ?? "cli", true);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* Table of contents scroll spy                                               */
/* -------------------------------------------------------------------------- */

const tocLinks = Array.from(
  document.querySelectorAll<HTMLAnchorElement>("[data-toc-link]"),
);

if (tocLinks.length > 0) {
  const headingPairs = tocLinks
    .map((link) => {
      const id = link.dataset.tocLink ?? "";
      const heading = document.getElementById(id);
      return heading ? { link, heading } : null;
    })
    .filter((pair): pair is { link: HTMLAnchorElement; heading: HTMLElement } => pair !== null);

  let tocTicking = false;

  const updateToc = (): void => {
    tocTicking = false;
    let current = headingPairs[0];
    for (const pair of headingPairs) {
      if (pair.heading.getBoundingClientRect().top <= 110) {
        current = pair;
      } else {
        break;
      }
    }
    headingPairs.forEach((pair) => {
      pair.link.classList.toggle("active", pair === current);
      if (pair === current) {
        pair.link.setAttribute("aria-current", "location");
      } else {
        pair.link.removeAttribute("aria-current");
      }
    });
  };

  const requestTocUpdate = (): void => {
    if (!tocTicking) {
      tocTicking = true;
      window.requestAnimationFrame(updateToc);
    }
  };

  window.addEventListener("scroll", requestTocUpdate, { passive: true });
  window.addEventListener("resize", requestTocUpdate);
  updateToc();
}

/* -------------------------------------------------------------------------- */
/* Legacy hash routes                                                         */
/* -------------------------------------------------------------------------- */

const legacyRoutes: Record<string, string> = {
  overview: "/",
  "getting-started": "/getting-started/",
  vscode: "/vscode/",
  mcp: "/mcp/",
  architecture: "/architecture/",
  cli: "/cli/",
  "project-state": "/project-state/",
  plugins: "/plugins/",
  writing: "/writing/",
  troubleshooting: "/troubleshooting/",
  changelog: "/changelog/",
};

if (window.location.pathname === "/" && window.location.hash.length > 1) {
  const hash = decodeURIComponent(window.location.hash.slice(1));
  const route = legacyRoutes[hash];
  if (route) {
    window.location.replace(route);
  }
}
