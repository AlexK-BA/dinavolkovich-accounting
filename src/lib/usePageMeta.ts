import { useEffect } from "react";

const ORIGIN = "https://finbizcentrum.pl";
/** Same as <title> in index.html. */
export const HOME_TITLE = "FINBIZ CENTRUM — Usługi księgowe w Polsce | Biuro rachunkowe";

/**
 * Sets the tab title and canonical URL of the open page; without a title it
 * sets the home page values. Every routed page calls it, because a visit can
 * start on any static page (scripts/static-pages.mjs) and continue elsewhere.
 */
export function usePageMeta(title?: string, path = "/") {
  useEffect(() => {
    document.title = title ? `${title} | FINBIZ CENTRUM` : HOME_TITLE;
    document
      .querySelector('link[rel="canonical"]')
      ?.setAttribute("href", ORIGIN + (title ? path : "/"));
  }, [title, path]);
}
