import { Marked, type Tokens } from "marked";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import diff from "highlight.js/lib/languages/diff";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import plaintext from "highlight.js/lib/languages/plaintext";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import { icon } from "./icons";
import { routeFor } from "./site";

hljs.registerLanguage("bash", bash);
hljs.registerAliases(["sh", "shell", "console", "zsh"], { languageName: "bash" });
hljs.registerLanguage("diff", diff);
hljs.registerLanguage("javascript", javascript);
hljs.registerAliases(["js", "mjs", "cjs"], { languageName: "javascript" });
hljs.registerLanguage("json", json);
hljs.registerAliases(["jsonc"], { languageName: "json" });
hljs.registerLanguage("markdown", markdown);
hljs.registerAliases(["md"], { languageName: "markdown" });
hljs.registerLanguage("plaintext", plaintext);
hljs.registerAliases(["text", "txt", "output"], { languageName: "plaintext" });
hljs.registerLanguage("typescript", typescript);
hljs.registerAliases(["ts", "tsx"], { languageName: "typescript" });
hljs.registerLanguage("xml", xml);
hljs.registerAliases(["html", "svg"], { languageName: "xml" });
hljs.registerLanguage("yaml", yaml);
hljs.registerAliases(["yml"], { languageName: "yaml" });

const LANGUAGE_LABELS: Record<string, string> = {
  bash: "Shell",
  diff: "Diff",
  javascript: "JavaScript",
  json: "JSON",
  markdown: "Markdown",
  plaintext: "Text",
  typescript: "TypeScript",
  xml: "HTML",
  yaml: "YAML",
};

export interface Heading {
  depth: 2 | 3;
  id: string;
  text: string;
}

export interface SearchSection {
  id: string;
  heading: string;
  text: string;
}

export interface RenderedMarkdown {
  html: string;
  headings: Heading[];
  sections: SearchSection[];
  title: string | null;
}

export interface RenderOptions {
  /** Slugs of every page, used to rewrite relative Markdown links. */
  knownSlugs: Set<string>;
  /** Drop the leading H1. Page templates render the title themselves. */
  dropFirstH1?: boolean;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function plainText(html: string): string {
  return decodeEntities(
    html
      .replace(/<svg[\s\S]*?<\/svg>/g, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section"
  );
}

function resolveHref(
  href: string,
  knownSlugs: Set<string>,
): { href: string; external: boolean } {
  const trimmed = href.trim();

  if (/^(https?:)?\/\//i.test(trimmed)) {
    return { href: trimmed, external: true };
  }

  if (trimmed.startsWith("mailto:") || trimmed.startsWith("#")) {
    return { href: trimmed, external: false };
  }

  const markdownLink = trimmed.match(
    /^(?:\.\/|\.\.\/|\/)?([a-z0-9-]+)\.md(#[^?]*)?$/i,
  );
  if (markdownLink) {
    const slug = markdownLink[1].toLowerCase();
    const hash = markdownLink[2] ?? "";
    if (slug === "changelog" && !knownSlugs.has(slug)) {
      return { href: `/changelog/${hash}`, external: false };
    }
    if (knownSlugs.has(slug)) {
      return { href: `${routeFor(slug)}${hash}`, external: false };
    }
  }

  if (trimmed === "../CHANGELOG.md" || trimmed === "../../CHANGELOG.md") {
    return { href: "/changelog/", external: false };
  }

  return { href: trimmed, external: false };
}

function highlightCode(text: string, language: string): string {
  if (hljs.getLanguage(language)) {
    try {
      return hljs.highlight(text, { language, ignoreIllegals: true }).value;
    } catch {
      // Fall back to escaped plain text when a grammar rejects the input.
    }
  }

  return escapeHtml(text);
}

export function renderMarkdown(
  source: string,
  options: RenderOptions,
): RenderedMarkdown {
  const headings: Heading[] = [];
  const usedIds = new Map<string, number>();
  let pageTitle: string | null = null;
  let droppedH1 = false;

  const uniqueId = (text: string): string => {
    const base = slugify(text);
    const count = usedIds.get(base) ?? 0;
    usedIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  const markdown = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      heading(token: Tokens.Heading): string {
        const inner = this.parser.parseInline(token.tokens);
        const text = plainText(inner);

        if (token.depth === 1) {
          pageTitle ??= text;
          if (options.dropFirstH1 && !droppedH1) {
            droppedH1 = true;
            return "";
          }
          return `<h1>${inner}</h1>\n`;
        }

        const id = uniqueId(text);
        if (token.depth === 2 || token.depth === 3) {
          headings.push({ depth: token.depth, id, text });
        }

        const anchor = `<a class="heading-anchor" href="#${id}" aria-label="Link to ${escapeHtml(text)}">${icon("link")}</a>`;
        return `<h${token.depth} id="${id}">${inner}${anchor}</h${token.depth}>\n`;
      },

      code(token: Tokens.Code): string {
        const rawLanguage = (token.lang ?? "")
          .trim()
          .split(/\s+/)[0]
          .toLowerCase();
        const language = rawLanguage || "text";
        const resolved = hljs.getLanguage(language)
          ? language
          : "plaintext";
        const label = LANGUAGE_LABELS[resolved] ?? resolved;
        const highlighted = highlightCode(token.text, resolved);

        return [
          `<figure class="code-block" data-language="${escapeHtml(resolved)}">`,
          `<figcaption class="code-head">`,
          `<span class="code-lang">${icon("terminal")}<span>${escapeHtml(label)}</span></span>`,
          `<button class="copy-code" type="button" data-copy-code aria-label="Copy code">`,
          `${icon("copy", "copy-icon")}<span class="copy-label">Copy</span>`,
          `${icon("check", "check-icon")}<span class="copied-label">Copied</span>`,
          `</button>`,
          `</figcaption>`,
          `<pre tabindex="0"><code class="hljs language-${escapeHtml(resolved)}">${highlighted}</code></pre>`,
          `</figure>\n`,
        ].join("");
      },

      table(token: Tokens.Table): string {
        let header = "";
        let cell = "";
        for (const item of token.header) {
          cell += this.tablecell(item);
        }
        header += this.tablerow({ text: cell });

        let body = "";
        for (const row of token.rows) {
          cell = "";
          for (const item of row) {
            cell += this.tablecell(item);
          }
          body += this.tablerow({ text: cell });
        }
        if (body) {
          body = `<tbody>${body}</tbody>`;
        }

        return `<div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table>\n<thead>\n${header}</thead>\n${body}</table></div>\n`;
      },

      link(token: Tokens.Link): string {
        const text = this.parser.parseInline(token.tokens);
        const resolved = resolveHref(token.href, options.knownSlugs);
        const title = token.title
          ? ` title="${escapeHtml(token.title)}"`
          : "";

        if (resolved.external) {
          return `<a href="${escapeHtml(resolved.href)}"${title} target="_blank" rel="noopener noreferrer">${text}${icon("arrow-up-right", "external-icon")}</a>`;
        }

        return `<a href="${escapeHtml(resolved.href)}"${title}>${text}</a>`;
      },
    },
  });

  const html = markdown.parse(source) as string;
  const sections = buildSections(html);

  return { html, headings, sections, title: pageTitle };
}

function buildSections(html: string): SearchSection[] {
  const sections: SearchSection[] = [];
  const h2Pattern = /<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g;
  const matches = [...html.matchAll(h2Pattern)];

  const clean = (chunk: string): string =>
    plainText(
      chunk
        .replace(/<button[\s\S]*?<\/button>/g, " ")
        .replace(/<figure class="code-block"[\s\S]*?<\/figure>/g, " ")
        .replace(/<a class="heading-anchor"[\s\S]*?<\/a>/g, " "),
    );

  if (matches.length === 0) {
    const text = clean(html);
    if (text) {
      sections.push({ id: "", heading: "", text: text.slice(0, 5000) });
    }
    return sections;
  }

  const intro = clean(html.slice(0, matches[0].index ?? 0));
  if (intro) {
    sections.push({ id: "", heading: "Introduction", text: intro.slice(0, 3000) });
  }

  matches.forEach((match, index) => {
    const start = match.index ?? 0;
    const nextStart = matches[index + 1]?.index ?? html.length;
    const chunk = html.slice(start, nextStart);
    const heading = plainText(match[2].replace(/<a class="heading-anchor"[\s\S]*?<\/a>/g, ""));
    const text = clean(chunk.replace(match[0], ""));

    sections.push({
      id: match[1],
      heading,
      text: text.slice(0, 6000),
    });
  });

  return sections;
}
