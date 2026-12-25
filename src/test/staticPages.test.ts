import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import services from "@/content/services.json";
import { LEGAL } from "@/content/legal";
import { HOME_TITLE } from "@/lib/usePageMeta";
import { pages, renderPage } from "../../scripts/static-pages.mjs";

const home = readFileSync("index.html", "utf8");
const all = pages(services);

describe("static pages", () => {
  it("home title in index.html matches the one set by the app", () => {
    expect(new DOMParser().parseFromString(home, "text/html").title).toBe(HOME_TITLE);
  });

  it("cover every address in the sitemap except the home page", () => {
    const sitemap = readFileSync("public/sitemap.xml", "utf8");
    const paths = [...sitemap.matchAll(/<loc>https:\/\/finbizcentrum\.pl(\/[^<]+)<\/loc>/g)].map(m => m[1]);
    expect(all.map(p => p.path).sort()).toEqual(paths.sort());
  });

  it("carry their own title, canonical and heading", () => {
    for (const page of all) {
      const html = renderPage(home, page);
      const doc = new DOMParser().parseFromString(html, "text/html");
      expect(doc.title).toBe(`${page.title} | FINBIZ CENTRUM`);
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(`https://finbizcentrum.pl${page.path}`);
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      expect(doc.querySelector("h1")?.textContent).toBe(page.title);
    }
  });

  it("use the same legal titles as the site", () => {
    const title = (path: string) => all.find(p => p.path === path)?.title;
    expect(title("/polityka-prywatnosci")).toBe(LEGAL.pl.privacy.title);
    expect(title("/regulamin")).toBe(LEGAL.pl.terms.title);
  });
});
