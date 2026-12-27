import fs from "node:fs";
import path from "node:path";

let iconDirectory = "";
const iconSourceCache = new Map<string, string>();
const usedIcons = new Set<string>();

/**
 * Point the icon loader at the installed Iconoir package.
 * Called once by the site builder before any icon is rendered.
 */
export function configureIcons(docsRoot: string): void {
  iconDirectory = path.join(
    docsRoot,
    "node_modules",
    "iconoir",
    "icons",
    "regular",
  );
  iconSourceCache.clear();
}

/** Names of every Iconoir icon rendered during this process. */
export function getUsedIcons(): string[] {
  return [...usedIcons].sort();
}

/**
 * Return an inline Iconoir SVG. Icons use `currentColor`, so color and size
 * come from the surrounding stylesheet.
 */
export function icon(name: string, className = ""): string {
  let source = iconSourceCache.get(name);

  if (source === undefined) {
    if (!iconDirectory) {
      throw new Error(
        "[devdiff-docs] configureIcons() must run before icon().",
      );
    }

    const file = path.join(iconDirectory, `${name}.svg`);
    if (!fs.existsSync(file)) {
      throw new Error(
        `[devdiff-docs] Unknown Iconoir icon "${name}". Check the name at https://iconoir.com.`,
      );
    }

    source = fs.readFileSync(file, "utf8").trim().replace(/\r\n/g, "\n");
    iconSourceCache.set(name, source);
  }

  usedIcons.add(name);
  const classes = ["icon", className].filter(Boolean).join(" ");
  return source.replace(
    "<svg ",
    `<svg class="${classes}" aria-hidden="true" focusable="false" `,
  );
}
