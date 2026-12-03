import type { Content } from "./content";

export interface Forbidden { pattern: string; why: string }

function strings(value: unknown, path: string, out: [string, string][]) {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) strings(v, path ? `${path}.${k}` : k, out);
  return out;
}

/** Project-specific phrases that must never appear (e.g. services the client may not offer). Checked on changed and unchanged text alike. */
export function checkForbidden(content: Content, rules: Forbidden[]): string[] {
  const compiled = rules.map((r) => ({ re: new RegExp(r.pattern, "iu"), why: r.why }));
  const problems: string[] = [];
  for (const [file, data] of Object.entries(content))
    for (const [path, text] of strings(data, "", []))
      for (const r of compiled) if (r.re.test(text)) problems.push(`${file}: ${path}: ${r.why}: «${text.slice(0, 80)}»`);
  return problems;
}

/**
 * Every object that holds translations must have all languages:
 * leaf form {pl:"..", ru:"..", en:".."} (non-empty strings) or subtree form {pl:{..}, ru:{..}, en:{..}}.
 */
export function checkLanguages(content: Content, langs: string[]): string[] {
  const problems: string[] = [];
  const rec = (file: string, v: unknown, path: string) => {
    if (Array.isArray(v)) return v.forEach((x, i) => rec(file, x, `${path}[${i}]`));
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    if (Object.keys(o).some((k) => langs.includes(k))) {
      const present = langs.filter((l) => l in o);
      const leaf = present.some((l) => typeof o[l] === "string");
      for (const l of langs) {
        if (leaf ? typeof o[l] !== "string" || !(o[l] as string).trim() : !o[l] || typeof o[l] !== "object") problems.push(`${file}: ${path || "(корень)"}: нет текста на языке ${l}`);
      }
      if (!leaf) for (const l of present) rec(file, o[l], path ? `${path}.${l}` : l);
      return;
    }
    for (const [k, x] of Object.entries(o)) rec(file, x, path ? `${path}.${k}` : k);
  };
  for (const [f, v] of Object.entries(content)) rec(f, v, "");
  return problems;
}

/** Tag skeleton of an HTML fragment: tags with their attributes, without text. Used to allow text-only edits in HTML. */
export function htmlSkeleton(html: string): string {
  return (html.match(/<[^>]+>/g) ?? []).join("");
}
