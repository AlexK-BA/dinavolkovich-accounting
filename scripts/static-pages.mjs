/**
 * Runs after `vite build`. GitHub Pages answers 404 for any address without a
 * file, so search engines skipped the service and legal pages. This writes a
 * real file for each of them (dist/uslugi/jdg.html is served as /uslugi/jdg)
 * with its own title, description, canonical and text for crawlers.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ORIGIN = "https://finbizcentrum.pl";

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Pages to write: path, title, description and optional list for the static text. */
export function pages(services) {
  const items = Object.entries(services.pl.items).map(([slug, [title, description, features]]) => ({
    path: `/uslugi/${slug}`, title, description, features,
  }));
  return [
    ...items,
    { path: "/polityka-prywatnosci", title: "Polityka prywatności (RODO)", description: "Zasady przetwarzania danych osobowych przez FINBIZ CENTRUM SP. Z O.O.", features: [] },
    { path: "/regulamin", title: "Regulamin serwisu finbizcentrum.pl", description: "Zasady korzystania z serwisu finbizcentrum.pl.", features: [] },
  ];
}

/** Replaces exactly one match, so a changed index.html fails the build instead of shipping wrong metadata. */
function swap(html, re, value) {
  const found = html.match(new RegExp(re.source, "g"))?.length ?? 0;
  if (found !== 1) throw new Error(`static-pages: expected one match for ${re}, found ${found}`);
  return html.replace(re, () => value);
}

export function renderPage(home, page) {
  const title = esc(`${page.title} | FINBIZ CENTRUM`);
  const description = esc(page.description);
  const list = page.features.length ? `<ul>${page.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : "";
  const main = `<main lang="pl"><h1>${esc(page.title)}</h1><p>${description}</p>${list}<p><a href="/">FINBIZ CENTRUM — strona główna</a> · <a href="/#contact">Kontakt</a></p></main>`;
  let html = home;
  html = swap(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  html = swap(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${description}" />`);
  for (const [attr, key] of [["property", "og"], ["name", "twitter"]]) {
    html = swap(html, new RegExp(`<meta ${attr}="${key}:title"[^>]*>`), `<meta ${attr}="${key}:title" content="${title}" />`);
    html = swap(html, new RegExp(`<meta ${attr}="${key}:description"[^>]*>`), `<meta ${attr}="${key}:description" content="${description}" />`);
  }
  html = swap(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${ORIGIN}${page.path}" />`);
  return swap(html, /<main lang="pl">[\s\S]*?<\/main>/, main);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const home = readFileSync(join(root, "dist/index.html"), "utf8");
  const services = JSON.parse(readFileSync(join(root, "src/content/services.json"), "utf8"));
  for (const page of pages(services)) {
    const file = join(root, "dist", `${page.path}.html`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, renderPage(home, page));
  }
}
