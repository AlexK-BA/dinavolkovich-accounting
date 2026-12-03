import type { Content } from "../content";
import type { Actor, ContentProvider, PreviewRef, PreviewStatus } from "./types";
import { checkForbidden, htmlSkeleton, type Forbidden } from "../rules";

/**
 * WordPress: only the text of allowed Gutenberg blocks (paragraphs, headings, list items, buttons...)
 * on allowed pages can be changed, plus page titles. Markup must stay the same: text-only edits.
 * Auth: Application Password (Users → Profile → Application Passwords) of a dedicated Editor user.
 * WordPress keeps its own revisions of every update, in addition to our history.
 */
export interface WordPressConfig {
  kind: "wordpress";
  url: string;                                   // https://example.com
  user: string;
  appPasswordEnv: string;                        // env var name holding the application password
  pages: { id: number; type?: "pages" | "posts"; label?: string }[];
  blocks?: string[];                             // allowed block names
  forbidden?: Forbidden[];
}

const DEFAULT_BLOCKS = ["core/paragraph", "core/heading", "core/list-item", "core/button", "core/quote"];

interface Seg { name: string; start: number; end: number; inner: string }

/** Finds simple (non-nested) allowed blocks and their inner HTML. */
export function parseBlocks(raw: string, allowed: string[]): Seg[] {
  const out: Seg[] = [];
  const re = /<!-- wp:([a-z0-9-]+(?:\/[a-z0-9-]+)?)(?: (\{.*?\}))? -->([\s\S]*?)<!-- \/wp:\1 -->/g;
  for (let m; (m = re.exec(raw)); ) {
    const name = m[1].includes("/") ? m[1] : `core/${m[1]}`;
    if (!allowed.includes(name) || m[3].includes("<!-- wp:")) continue;
    const innerStart = m.index + m[0].indexOf("-->") + 3;
    out.push({ name, start: innerStart, end: innerStart + m[3].length, inner: m[3] });
  }
  return out;
}

const key = (id: number) => `page-${id}`;

export class WordPressProvider implements ContentProvider {
  readonly kind = "wordpress";
  readonly lists = [];
  private raw = new Map<number, { content: string; modified: string; type: string }>();
  constructor(private cfg: WordPressConfig, private fetchImpl: typeof fetch = (...a) => fetch(...a)) {}

  get guide() {
    return `Контент — страницы WordPress: ${this.cfg.pages.map((p) => `${key(p.id)}${p.label ? ` (${p.label})` : ""}`).join(", ")}. ` +
      `Путь: ["title"] — заголовок страницы, ["blocks","<номер>"] — HTML-текст блока. Меняй только текст между тегами, теги и атрибуты оставляй как есть.`;
  }
  private auth() {
    const pass = process.env[this.cfg.appPasswordEnv] ?? "";
    return "Basic " + Buffer.from(`${this.cfg.user}:${pass}`).toString("base64");
  }
  private async wp<T = any>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetchImpl(`${this.cfg.url.replace(/\/$/, "")}/wp-json/wp/v2${path}`, {
      ...init, headers: { Authorization: this.auth(), "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    if (!res.ok) throw new Error(`WordPress ${init.method ?? "GET"} ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    return (await res.json()) as T;
  }
  private blocks() { return this.cfg.blocks ?? DEFAULT_BLOCKS; }

  async load() {
    const content: Content = {}, mods: string[] = [];
    for (const p of this.cfg.pages) {
      const type = p.type ?? "pages";
      const page = await this.wp(`/${type}/${p.id}?context=edit`);
      this.raw.set(p.id, { content: page.content.raw, modified: page.modified_gmt, type });
      const blocks: Record<string, string> = {};
      parseBlocks(page.content.raw, this.blocks()).forEach((b, i) => { blocks[String(i)] = b.inner.trim(); });
      content[key(p.id)] = { title: page.title.raw, blocks };
      mods.push(`${p.id}@${page.modified_gmt}`);
    }
    return { base: mods.join(","), content };
  }

  validate(content: Content, original: Content): string[] {
    const problems = checkForbidden(content, this.cfg.forbidden ?? []);
    for (const [k, v] of Object.entries(content)) {
      const o = (original[k] as any)?.blocks ?? {}, n = (v as any).blocks ?? {};
      for (const i of Object.keys(n)) if (htmlSkeleton(n[i]) !== htmlSkeleton(o[i] ?? "")) problems.push(`${k}: блок ${i}: можно менять только текст, разметку трогать нельзя`);
      if (/<[^>]+>/.test((v as any).title ?? "")) problems.push(`${k}: в заголовке не должно быть HTML`);
    }
    return problems;
  }

  /** Rebuilds raw page content with the new block texts. */
  render(id: number, page: { title: string; blocks: Record<string, string> }): string {
    const raw = this.raw.get(id)!.content;
    const segs = parseBlocks(raw, this.blocks());
    let out = raw;
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      const next = page.blocks[String(i)];
      if (next === undefined || next === s.inner.trim()) continue;
      const lead = s.inner.match(/^\s*/)?.[0] ?? "", trail = s.inner.match(/\s*$/)?.[0] ?? "";
      out = out.slice(0, s.start) + lead + next + trail + out.slice(s.end);
    }
    return out;
  }

  /** No public preview without extra plugins: the preview is the list of changes; nothing is written yet. */
  async createPreview(content: Content, original: Content, base: string): Promise<PreviewRef> {
    const changed: Record<string, { title: string; content: string }> = {};
    for (const p of this.cfg.pages) {
      const k = key(p.id);
      if (JSON.stringify(content[k]) === JSON.stringify(original[k])) continue;
      const page = content[k] as { title: string; blocks: Record<string, string> };
      changed[String(p.id)] = { title: page.title, content: this.render(p.id, page) };
    }
    return { ref: JSON.stringify({ base, changed }) };
  }
  async previewStatus(): Promise<PreviewStatus> { return { previewUrl: null, checks: "none" }; }

  async publish(ref: PreviewRef, actor: Actor) {
    const { base, changed } = JSON.parse(ref.ref) as { base: string; changed: Record<string, { title: string; content: string }> };
    const current = await this.load();
    if (current.base !== base) throw new Error("Страница изменилась с момента превью. Отмените правки и сделайте их заново.");
    const ids: string[] = [];
    for (const [id, page] of Object.entries(changed)) {
      const type = this.raw.get(Number(id))?.type ?? "pages";
      const r = await this.wp(`/${type}/${id}`, { method: "POST", body: JSON.stringify({ title: page.title, content: page.content }) });
      ids.push(`${id}@${r.modified_gmt}`);
    }
    void actor;
    return { id: `wp:${ids.join(",")}` };
  }
  async cancel() { /* nothing was written */ }
}
