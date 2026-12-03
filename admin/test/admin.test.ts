import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { signInitData, verifyInitData } from "../lib/telegram";
import { applyOp, applyAll, inverse, resolveRemovals, EditError, type Content, type EditableList } from "../lib/content";
import { MemoryStore, setStoreForTests } from "../lib/store";
import { beforeChat, afterChat, beforePreview, beforePublish, afterPublish, LimitError } from "../lib/guards";
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from "../lib/settings";
import { checkLogin, hashPassword, saveUser, issueToken, verifyToken, createApiToken, AuthError } from "../lib/auth";
import { runClaude } from "../lib/claude";
import { FINBIZ, validateProject } from "../lib/projects";
import { checkLanguages } from "../lib/rules";
import { GitJsonProvider } from "../lib/providers/git-json";
import { WordPressProvider, parseBlocks } from "../lib/providers/wordpress";
import { GitHubRepo } from "../lib/github";
import { FORBIDDEN } from "../../scripts/content-rules.mjs";

process.env.SESSION_SECRET = "x".repeat(40);
const SITE = "../../src/content/";
const load = (): Content => Object.fromEntries(["texts.json", "services.json", "faq.json", "contacts.json"]
  .map((f) => [f, JSON.parse(readFileSync(new URL(SITE + f, import.meta.url), "utf8"))]));
const finbiz = new GitJsonProvider(FINBIZ.provider as any);
const FAQ: EditableList[] = [{ file: "faq.json", path: [], label: "FAQ", maxItems: 20 }];
const S = (l: Partial<Settings["limits"]> = {}): Settings => ({ ...DEFAULT_SETTINGS, limits: { ...DEFAULT_SETTINGS.limits, ...l } });

describe("finbiz project rules", () => {
  it("forbidden patterns mirror the site's scripts/content-rules.mjs", () => {
    expect((FINBIZ.provider as any).forbidden.map((f: any) => f.pattern)).toEqual(FORBIDDEN.map((f: any) => f.re.source));
  });
  it("current site content passes the project rules", () => {
    expect(finbiz.validate(load())).toEqual([]);
  });
  it("catches forbidden services and missing languages", () => {
    const c = load();
    (c["texts.json"] as any)["hero.desc"].pl = "Oferujemy konsultacje podatkowe";
    (c["texts.json"] as any)["hero.desc"].en = "";
    const p = finbiz.validate(c).join("\n");
    expect(p).toMatch(/consultations/); expect(p).toMatch(/языке en/);
  });
  it("services.json (subtree per language) is checked too", () => {
    const c = load(); delete (c["services.json"] as any).en;
    expect(checkLanguages(c, ["pl", "ru", "en"]).join()).toMatch(/services.json.*en/);
  });
  it("project config validation", () => {
    expect(validateProject({ id: "x", name: "", provider: { kind: "wordpress", url: "http://a", user: "", appPasswordEnv: "", pages: [] } } as any).length).toBeGreaterThan(2);
    expect(validateProject({ id: "client-wp", name: "c", provider: { kind: "wordpress", url: "https://c.pl", user: "bot", appPasswordEnv: "WP_PASS", pages: [{ id: 2 }] } })).toEqual([]);
  });
});

describe("telegram initData", () => {
  const token = "123:abc";
  it("accepts a valid signature and rejects tampering and old data", () => {
    const now = Date.now();
    const data = signInitData({ auth_date: String(Math.floor(now / 1000)), user: JSON.stringify({ id: 42 }) }, token);
    expect(verifyInitData(data, token, 3600, now)?.id).toBe(42);
    expect(verifyInitData(data.replace("42", "43"), token, 3600, now)).toBeNull();
    expect(verifyInitData(data, "other", 3600, now)).toBeNull();
    expect(verifyInitData(data, token, 3600, now + 2 * 3600 * 1000)).toBeNull();
  });
});

describe("content edits", () => {
  it("changes only existing text", () => {
    const c = load();
    const op = applyOp(c, { kind: "set", file: "texts.json", path: ["contact.hours.val", "ru"], value: "Пн — Пт: 9:00 — 18:00" });
    expect(op.kind === "set" && op.old).toContain("10:00");
    expect(() => applyOp(c, { kind: "set", file: "texts.json", path: ["new.key", "ru"], value: "x" })).toThrow(EditError);
    expect(() => applyOp(c, { kind: "set", file: "texts.json", path: ["hero.desc"], value: "x" })).toThrow(EditError);
    expect(() => applyOp(c, { kind: "set", file: "legal.ts", path: ["a"], value: "x" })).toThrow(EditError);
  });
  it("list items must match the existing shape (all languages)", () => {
    const c = load();
    expect(() => applyOp(c, { kind: "list_add", file: "faq.json", path: [], item: { q: { pl: "P?", ru: "В?" }, a: { pl: "O", ru: "О", en: "A" } } }, FAQ)).toThrow(EditError);
    expect(() => applyOp(c, { kind: "list_add", file: "texts.json", path: [], item: {} }, FAQ)).toThrow(/нельзя/);
    applyOp(c, { kind: "list_add", file: "faq.json", path: [], item: { q: { pl: "P?", ru: "В?", en: "Q?" }, a: { pl: "O", ru: "О", en: "A" } } }, FAQ);
  });
  it("rollback restores texts and lists", () => {
    const original = load(), c = load();
    const applied = applyAll(c, [
      { kind: "set", file: "contacts.json", path: ["email"], value: "biuro@finbizcentrum.pl" },
      { kind: "list_add", file: "faq.json", path: [], item: { q: { pl: "P?", ru: "В?", en: "Q?" }, a: { pl: "O", ru: "О", en: "A" } } },
      { kind: "list_remove", file: "faq.json", path: [], index: 0 },
    ], FAQ);
    applyAll(c, resolveRemovals(c, inverse(applied)), FAQ);
    expect((c["contacts.json"] as any).email).toBe((original["contacts.json"] as any).email);
    expect((c["faq.json"] as any[]).map((i) => i.q.pl).sort()).toEqual((original["faq.json"] as any[]).map((i) => i.q.pl).sort());
  });
  it("too many ops in one draft are refused", () => {
    const ops = Array.from({ length: 61 }, () => ({ kind: "set" as const, file: "contacts.json", path: ["email"], value: "a@b.c" }));
    expect(() => applyAll(load(), ops)).toThrow(/Слишком много/);
  });
});

describe("guards (token and build budget)", () => {
  let store: MemoryStore;
  beforeEach(() => { store = new MemoryStore(); });
  it("daily and burst limits for clients; superadmin skips them", async () => {
    const s = S({ requestsPerDay: 2, requestsPerMinute: 10 });
    for (let i = 0; i < 2; i++) { await beforeChat(store, "dina", "client", s); await afterChat(store, "dina", 0, s); }
    await expect(beforeChat(store, "dina", "client", s)).rejects.toThrow(LimitError);
    const b = S({ requestsPerMinute: 1 });
    await beforeChat(store, "x", "client", b); await afterChat(store, "x", 0, b);
    await expect(beforeChat(store, "x", "client", b)).rejects.toThrow(/часто/);
    await beforeChat(store, "alex", "superadmin", s); await afterChat(store, "alex", 0, s);
  });
  it("one request at a time per user (no parallel loops)", async () => {
    await beforeChat(store, "dina", "client", S());
    await expect(beforeChat(store, "dina", "client", S())).rejects.toThrow(/обрабатывается/);
    await afterChat(store, "dina", 10, S());
    await beforeChat(store, "dina", "client", S());
  });
  it("monthly per-user and global budgets", async () => {
    await beforeChat(store, "dina", "client", S()); await afterChat(store, "dina", 1500, S({ tokensPerMonth: 1000 }));
    await expect(beforeChat(store, "dina", "client", S({ tokensPerMonth: 1000 }))).rejects.toThrow(/Месячный/);
    await expect(beforeChat(store, "alex", "superadmin", S({ globalTokensPerMonth: 1000 }))).rejects.toThrow(/Общий/);
  });
  it("previews per day, publishes per day and cooldown per project", async () => {
    const s = S({ previewsPerDay: 1, publishesPerDay: 1, publishCooldownSec: 60 });
    await beforePreview(store, "finbiz", "client", s);
    await expect(beforePreview(store, "finbiz", "client", s)).rejects.toThrow(/превью/);
    const t0 = new Date("2026-12-03T10:00:00Z");
    await beforePublish(store, "finbiz", "client", s, t0); await afterPublish(store, "finbiz", t0);
    await expect(beforePublish(store, "finbiz", "client", s, new Date(t0.getTime() + 30_000))).rejects.toThrow(/только что/);
    await expect(beforePublish(store, "finbiz", "client", s, new Date(t0.getTime() + 120_000))).rejects.toThrow(/публикаций/);
  });
  it("settings are clamped and models whitelisted", () => {
    const s = sanitizeSettings({ model: "gpt-x", maxTokens: 999999, limits: { requestsPerDay: -5 } as any }, DEFAULT_SETTINGS);
    expect(s.model).toBe(DEFAULT_SETTINGS.model); expect(s.maxTokens).toBe(4096); expect(s.limits.requestsPerDay).toBe(0);
    expect(s.limits.publishCooldownSec).toBe(DEFAULT_SETTINGS.limits.publishCooldownSec);
  });
});

describe("auth and MCP", () => {
  it("password + own Telegram account; lockout; API tokens for MCP", async () => {
    const store = new MemoryStore(); setStoreForTests(store);
    await saveUser(store, { login: "dina", name: "Дина", role: "client", telegramId: 42, passwordHash: await hashPassword("correct-horse"), projects: ["finbiz"] });
    const u = await checkLogin(store, "dina", "correct-horse", 42);
    expect((await verifyToken(await issueToken(u), store)).projects).toEqual(["finbiz"]);
    await expect(checkLogin(store, "dina", "correct-horse", 99)).rejects.toThrow(AuthError);
    for (let i = 0; i < 5; i++) await checkLogin(store, "dina", "bad", 42).catch(() => undefined);
    await expect(checkLogin(store, "dina", "correct-horse", 42)).rejects.toThrow(/Слишком много/);

    const t = await createApiToken(store, "dina");
    const { POST } = await import("../api/mcp");
    const call = (body: unknown, tok = t) => POST(new Request("https://x/api/mcp", { method: "POST", headers: { authorization: `Bearer ${tok}` }, body: JSON.stringify(body) }));
    const list = await (await call({ jsonrpc: "2.0", id: 1, method: "tools/list" })).json();
    expect(list.result.tools.map((x: any) => x.name)).toContain("set_text");
    const projects = await (await call({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "list_projects", arguments: {} } })).json();
    expect(projects.result.content[0].text).toMatch(/finbiz/);
    const denied = await (await call({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "project_guide", arguments: { project: "other" } } })).json();
    expect(denied.result.isError).toBe(true);
    const bad = await (await call({ jsonrpc: "2.0", id: 4, method: "tools/list" }, "cb_wrong")).json();
    expect(bad.error.code).toBe(-32001);
  });
});

describe("wordpress provider", () => {
  const raw = `<!-- wp:heading --><h2 class="x">Наши услуги</h2><!-- /wp:heading -->
<!-- wp:paragraph -->
<p>Ведём <strong>JDG</strong> и spółki.</p>
<!-- /wp:paragraph -->
<!-- wp:image {"id":5} --><figure><img src="a.jpg"/></figure><!-- /wp:image -->`;
  const fetchImpl = (async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST") return new Response(JSON.stringify({ modified_gmt: "2026-12-03T11:00:00" }));
    return new Response(JSON.stringify({ title: { raw: "Главная" }, content: { raw }, modified_gmt: "2026-12-03T10:00:00" }));
  }) as unknown as typeof fetch;
  const cfg = { kind: "wordpress" as const, url: "https://c.pl", user: "bot", appPasswordEnv: "WP_PASS", pages: [{ id: 7 }], forbidden: [{ pattern: "konsultac", why: "no" }] };
  it("exposes only text blocks; images are not editable", () => {
    expect(parseBlocks(raw, ["core/paragraph", "core/heading"]).map((b) => b.name)).toEqual(["core/heading", "core/paragraph"]);
  });
  it("allows text-only edits and keeps markup", async () => {
    const p = new WordPressProvider(cfg, fetchImpl);
    const { base, content: original } = await p.load();
    const c = structuredClone(original);
    applyOp(c, { kind: "set", file: "page-7", path: ["blocks", "1"], value: "<p>Ведём <strong>JDG</strong>, spółki i kadry.</p>" });
    expect(p.validate(c, original)).toEqual([]);
    const ref = await p.createPreview(c, original, base);
    const out = JSON.parse(ref.ref).changed["7"].content as string;
    expect(out).toContain("spółki i kadry.</p>\n<!-- /wp:paragraph -->");
    expect(out).toContain('<!-- wp:image {"id":5} -->');
    expect((await p.publish(ref, { name: "D", login: "d", tid: 1 })).id).toMatch(/^wp:7@/);
    const bad = structuredClone(original);
    applyOp(bad, { kind: "set", file: "page-7", path: ["blocks", "1"], value: "<p>konsultacje <a href='x'>тут</a></p>" });
    const problems = p.validate(bad, original).join("\n");
    expect(problems).toMatch(/разметку/); expect(problems).toMatch(/no/);
  });
});

describe("github", () => {
  it("preview link comes from Vercel's PR check of the right project", async () => {
    const gh = new GitHubRepo("o/r", "t", "main", (async () => new Response(JSON.stringify({ check_runs: [
      { name: "build", output: { summary: "" } },
      { name: "Vercel Preview Comments", output: { summary: "[Go](https://vercel.live/open-feedback/dinavolkovich-accounting-git-content-dina-abc-alexs-projects-86d525b6.vercel.app?via=x)" } },
    ] }))) as unknown as typeof fetch);
    expect(await gh.previewUrl("sha", "dinavolkovich-accounting")).toBe("https://dinavolkovich-accounting-git-content-dina-abc-alexs-projects-86d525b6.vercel.app");
    expect(await gh.previewUrl("sha", "other-project")).toBeNull();
  });
});

describe("claude tool loop", () => {
  it("runs tools, counts tokens, stops at text", async () => {
    const replies = [
      { content: [{ type: "tool_use", id: "t1", name: "find_text", input: { query: "часы" } }], stop_reason: "tool_use", usage: { input_tokens: 100, output_tokens: 20 } },
      { content: [{ type: "text", text: "Поменяла часы." }], stop_reason: "end_turn", usage: { input_tokens: 150, output_tokens: 10 } },
    ];
    const calls: string[] = [];
    const r = await runClaude({ settings: DEFAULT_SETTINGS, system: "s", history: [{ role: "user", content: "hi" }], tools: [],
      runTool: async (n) => { calls.push(n); return "ok"; }, fetchImpl: (async () => new Response(JSON.stringify(replies.shift()))) as unknown as typeof fetch, apiKey: "k" });
    expect(calls).toEqual(["find_text"]); expect(r.reply).toBe("Поменяла часы."); expect(r.tokens).toBe(280);
  });
  it("stops after maxToolRounds even if the model keeps calling tools", async () => {
    let n = 0;
    const loop = (async () => { n++; return new Response(JSON.stringify({ content: [{ type: "tool_use", id: `t${n}`, name: "find_text", input: {} }], stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } })); }) as unknown as typeof fetch;
    const r = await runClaude({ settings: { ...DEFAULT_SETTINGS, maxToolRounds: 3 }, system: "s", history: [{ role: "user", content: "x" }], tools: [], runTool: async () => "ok", fetchImpl: loop, apiKey: "k" });
    expect(n).toBe(4); expect(r.reply).toMatch(/сложным/);
  });
});
