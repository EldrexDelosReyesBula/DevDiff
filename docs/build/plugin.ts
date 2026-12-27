import fs from "node:fs";
import path from "node:path";
import type { Plugin, PreviewServer, ViteDevServer } from "vite";
import { configureIcons } from "../src/icons";
import { renderMarkdown, type RenderedMarkdown } from "../src/markdown";
import {
  REPO_URL,
  getNavGroups,
  loadPages,
  type LoadedPage,
  type NavGroup,
} from "../src/site";
import {
  renderDocPage,
  renderNotFoundPage,
  renderOverviewPage,
} from "../src/templates";

interface SiteData {
  pages: LoadedPage[];
  navGroups: NavGroup[];
  knownSlugs: Set<string>;
  rendered: Map<string, RenderedMarkdown>;
}

interface DevdiffDocsOptions {
  docsRoot: string;
  siteUrl?: string;
}

function resolveSiteUrl(explicit?: string): string {
  const fromEnv =
    process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "");
  const value = explicit || fromEnv || "http://localhost:5173";
  return value.replace(/\/+$/, "") || "http://localhost:5173";
}

function buildSite(docsRoot: string): SiteData {
  configureIcons(docsRoot);
  const pages = loadPages(docsRoot);
  const knownSlugs = new Set(pages.map((page) => page.slug));
  const rendered = new Map<string, RenderedMarkdown>();

  for (const page of pages) {
    rendered.set(
      page.slug,
      renderMarkdown(page.markdown, { knownSlugs, dropFirstH1: true }),
    );
  }

  return {
    pages,
    navGroups: getNavGroups(pages),
    knownSlugs,
    rendered,
  };
}

function findPageByPath(pages: LoadedPage[], pathname: string): LoadedPage | undefined {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") {
    return pages.find((page) => page.slug === "overview");
  }
  const slug = clean.replace(/^\/+/, "");
  return pages.find((page) => page.slug === slug);
}

function renderPageHtml(
  site: SiteData,
  page: LoadedPage,
  context: { siteUrl: string; assetTags: string; year: number },
): string {
  const rendered = site.rendered.get(page.slug);
  if (!rendered) {
    throw new Error(`[devdiff-docs] Page was not rendered: ${page.slug}`);
  }

  const input = {
    page,
    pages: site.pages,
    navGroups: site.navGroups,
    rendered,
    siteUrl: context.siteUrl,
    assetTags: context.assetTags,
    year: context.year,
  };

  return page.slug === "overview"
    ? renderOverviewPage(input)
    : renderDocPage(input);
}

function buildSearchIndex(site: SiteData): unknown {
  return site.pages.map((page) => {
    const rendered = site.rendered.get(page.slug);
    return {
      slug: page.slug,
      title: page.title,
      description: page.description,
      url: page.route,
      headings: (rendered?.headings ?? []).map((heading) => ({
        id: heading.id,
        text: heading.text,
      })),
      sections: rendered?.sections ?? [],
    };
  });
}

function buildLlmsTxt(site: SiteData, siteUrl: string): string {
  const url = (route: string) => `${siteUrl}${route === "/" ? "/" : route}`;
  const lines: string[] = [
    "# DevDiff",
    "",
    "> DevDiff reads Git changes, records the evidence in .devdiff, and turns active change records into reviewable changelog entries. Local-first, open source under the MIT License; AI is optional and not required.",
    "",
    "DevDiff v2 is a TypeScript monorepo with one core engine and thin interfaces: CLI, VS Code extension, MCP server, and CI adapter. Git analysis works without an AI provider. Every page in this documentation is available as Markdown at the URL shown below.",
    "",
    "## Documentation",
    "",
    ...site.pages.map(
      (page) => `- [${page.title}](${url(page.rawPath)}): ${page.description}`,
    ),
    "",
    "## Optional",
    "",
    `- [Full documentation in one file](${siteUrl}/llms-full.txt): Every documentation page and the changelog in a single Markdown file.`,
    `- [Documentation pages](${siteUrl}/): HTML documentation with search, table of contents, and dark mode.`,
    `- [Search index](${siteUrl}/search-index.json): JSON index of pages and sections used by the documentation search.`,
    `- [AI access guide](${url("/ai/")}): How to use these endpoints and the MCP server with AI tools.`,
    `- [Source code](${REPO_URL}): MIT-licensed source repository.`,
    "",
  ];
  return lines.join("\n");
}

function buildLlmsFullTxt(site: SiteData, siteUrl: string, generatedAt: string): string {
  const parts: string[] = [
    "# DevDiff documentation (complete)",
    "",
    `> Generated on ${generatedAt} from docs/pages and CHANGELOG.md. Canonical HTML documentation: ${siteUrl}/`,
    "",
    "This file contains every DevDiff documentation page in Markdown. Each section includes its canonical URL and Markdown source URL.",
    "",
  ];

  for (const page of site.pages) {
    const canonical = `${siteUrl}${page.route}`;
    parts.push(
      "---",
      "",
      `<!-- Page: ${page.title} | HTML: ${canonical} | Markdown: ${siteUrl}${page.rawPath} -->`,
      "",
      page.markdown.trim(),
      "",
    );
  }

  parts.push("---", "");
  return parts.join("\n");
}

function buildSitemap(site: SiteData, siteUrl: string, lastmod: string): string {
  const urls = site.pages
    .map(
      (page) =>
        `  <url>\n    <loc>${siteUrl}${page.route}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function buildRobots(siteUrl: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

function extractAssetTags(html: string): string {
  const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i);
  const head = headMatch?.[1] ?? "";
  const tags = [
    ...head.matchAll(
      /<script[^>]*src="[^"]+"[^>]*><\/script>|<link[^>]*rel="(?:stylesheet|modulepreload)"[^>]*>/g,
    ),
  ].map((match) => match[0]);

  if (tags.length === 0) {
    throw new Error(
      "[devdiff-docs] Could not find built script or stylesheet tags in dist/index.html.",
    );
  }

  return tags.join("\n  ");
}

function writeFile(root: string, relativePath: string, contents: string): void {
  const target = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents, "utf8");
}

function sendResponse(
  res: import("node:http").ServerResponse,
  status: number,
  type: string,
  body: string,
): void {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", "no-cache");
  res.end(body);
}

function sendRedirect(
  res: import("node:http").ServerResponse,
  location: string,
): void {
  res.statusCode = 308;
  res.setHeader("Location", location);
  res.end();
}

export function devdiffDocs(options: DevdiffDocsOptions): Plugin {
  const { docsRoot } = options;
  const siteUrl = resolveSiteUrl(options.siteUrl);
  let outDir = path.join(docsRoot, "dist");
  let isBuild = false;

  return {
    name: "devdiff-docs",

    configResolved(config) {
      isBuild = config.command === "build";
      outDir = config.build.outDir.startsWith("/")
        ? config.build.outDir
        : path.join(config.root, config.build.outDir);
    },

    configureServer(server: ViteDevServer) {
      const respond = sendResponse;

      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }

        const rawUrl = req.url ?? "/";
        const pathname = decodeURIComponent(rawUrl.split("?")[0] ?? "/");

        if (pathname.startsWith("/@") || pathname.startsWith("/node_modules/")) {
          next();
          return;
        }

        const generatedPaths = new Set([
          "/llms.txt",
          "/llms-full.txt",
          "/search-index.json",
          "/sitemap.xml",
          "/robots.txt",
        ]);
        const isMarkdownRequest = pathname.endsWith(".md");
        if (
          /\.[a-z0-9]+$/i.test(pathname) &&
          !isMarkdownRequest &&
          !generatedPaths.has(pathname)
        ) {
          next();
          return;
        }

        const site = buildSite(docsRoot);
        const now = new Date();
        const year = now.getFullYear();
        const context = {
          siteUrl,
          assetTags: `<script type="module" src="/src/client.ts"></script>`,
          year,
        };

        const markdownPage = pathname.startsWith("/") && pathname.endsWith(".md")
          ? site.pages.find((candidate) => candidate.rawPath === pathname)
          : undefined;
        if (markdownPage) {
          respond(res, 200, "text/markdown; charset=utf-8", `${markdownPage.markdown.trim()}\n`);
          return;
        }

        const generatedFiles: Record<string, { type: string; body: () => string }> = {
          "/llms.txt": {
            type: "text/plain; charset=utf-8",
            body: () => buildLlmsTxt(site, siteUrl),
          },
          "/llms-full.txt": {
            type: "text/plain; charset=utf-8",
            body: () => buildLlmsFullTxt(site, siteUrl, now.toISOString().slice(0, 10)),
          },
          "/search-index.json": {
            type: "application/json; charset=utf-8",
            body: () => JSON.stringify(buildSearchIndex(site)),
          },
          "/sitemap.xml": {
            type: "application/xml; charset=utf-8",
            body: () => buildSitemap(site, siteUrl, now.toISOString().slice(0, 10)),
          },
          "/robots.txt": {
            type: "text/plain; charset=utf-8",
            body: () => buildRobots(siteUrl),
          },
        };
        const generated = generatedFiles[pathname];
        if (generated) {
          respond(res, 200, generated.type, generated.body());
          return;
        }

        if (isMarkdownRequest) {
          next();
          return;
        }

        const accept = req.headers.accept ?? "";
        if (!accept.includes("text/html") && accept !== "*/*") {
          next();
          return;
        }

        const page = findPageByPath(site.pages, pathname);

        if (page) {
          if (pathname !== page.route) {
            const query = rawUrl.includes("?")
              ? rawUrl.slice(rawUrl.indexOf("?"))
              : "";
            sendRedirect(res, `${page.route}${query}`);
            return;
          }
          respond(
            res,
            200,
            "text/html; charset=utf-8",
            renderPageHtml(site, page, context),
          );
          return;
        }

        if (accept.includes("text/html")) {
          respond(
            res,
            404,
            "text/html; charset=utf-8",
            renderNotFoundPage({
              siteUrl,
              assetTags: context.assetTags,
              navGroups: site.navGroups,
              year: context.year,
            }),
          );
          return;
        }

        next();
      });
    },

    configurePreviewServer(server: PreviewServer) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }

        const rawUrl = req.url ?? "/";
        const queryIndex = rawUrl.indexOf("?");
        const pathPart = queryIndex >= 0 ? rawUrl.slice(0, queryIndex) : rawUrl;
        const query = queryIndex >= 0 ? rawUrl.slice(queryIndex) : "";
        const pathname = decodeURIComponent(pathPart || "/");

        if (
          pathname.startsWith("/@") ||
          pathname.startsWith("/node_modules/") ||
          /\.[a-z0-9]+$/i.test(pathname)
        ) {
          next();
          return;
        }

        const accept = req.headers.accept ?? "";
        if (!accept.includes("text/html") && accept !== "*/*") {
          next();
          return;
        }

        const page = findPageByPath(loadPages(docsRoot), pathname);
        if (page) {
          if (pathname !== page.route) {
            sendRedirect(res, `${page.route}${query}`);
            return;
          }
          const target = path.join(
            outDir,
            page.slug === "overview"
              ? "index.html"
              : path.join(page.slug, "index.html"),
          );
          if (fs.existsSync(target)) {
            sendResponse(
              res,
              200,
              "text/html; charset=utf-8",
              fs.readFileSync(target, "utf8"),
            );
            return;
          }
          next();
          return;
        }

        const notFound = path.join(outDir, "404.html");
        if (fs.existsSync(notFound)) {
          sendResponse(
            res,
            404,
            "text/html; charset=utf-8",
            fs.readFileSync(notFound, "utf8"),
          );
        } else {
          sendResponse(res, 404, "text/plain; charset=utf-8", "Not found");
        }
      });
    },

    closeBundle() {
      if (!isBuild) {
        return;
      }

      const builtEntryPath = path.join(outDir, "index.html");
      if (!fs.existsSync(builtEntryPath)) {
        return;
      }

      const entryHtml = fs.readFileSync(builtEntryPath, "utf8");
      const assetTags = extractAssetTags(entryHtml);
      const site = buildSite(docsRoot);
      const now = new Date();
      const year = now.getFullYear();
      const generatedAt = now.toISOString().slice(0, 10);
      const context = { siteUrl, assetTags, year };

      for (const page of site.pages) {
        const html = renderPageHtml(site, page, context);
        const target =
          page.slug === "overview"
            ? "index.html"
            : path.join(page.slug, "index.html");
        writeFile(outDir, target, html);
        writeFile(outDir, page.rawPath.replace(/^\//, ""), `${page.markdown.trim()}\n`);
      }

      writeFile(
        outDir,
        "404.html",
        renderNotFoundPage({
          siteUrl,
          assetTags,
          navGroups: site.navGroups,
          year,
        }),
      );
      writeFile(outDir, "llms.txt", buildLlmsTxt(site, siteUrl));
      writeFile(
        outDir,
        "llms-full.txt",
        buildLlmsFullTxt(site, siteUrl, generatedAt),
      );
      writeFile(
        outDir,
        "search-index.json",
        JSON.stringify(buildSearchIndex(site)),
      );
      writeFile(outDir, "sitemap.xml", buildSitemap(site, siteUrl, generatedAt));
      writeFile(outDir, "robots.txt", buildRobots(siteUrl));
    },
  };
}
