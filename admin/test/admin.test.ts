import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { signInitData, verifyInitData } from "../lib/telegram";
import { applyOp, applyAll, inverse, resolveFaqRemovals, validate, EditError, type Content } from "../lib/content";
import { MemoryStore } from "../lib/store";
import { takeRequest, addTokens, LimitError } from "../lib/limits";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../lib/settings";
import { checkLogin, hashPassword, saveUser, issueToken, verifyToken, AuthError } from "../lib/auth";
import { runClaude } from "../lib/claude";

const SITE = "../../src/content/";
const load = (): Content => ({
  "texts.json": JSON.parse(readFileSync(new URL(SITE + "texts.json", import.meta.url), "utf8")),
  "services.json": JSON.parse(readFileSync(new URL(SITE + "services.json", import.meta.url), "utf8")),
  "faq.json": JSON.parse(readFileSync(new URL(SITE + "faq.json", import.meta.url), "utf8")),
  "contacts.json": JSON.parse(readFileSync(new URL(SITE + "contacts.json", import.meta.url), "utf8")),
});

describe("content rules copy", () => {
  it("admin copy of content rules is identical to the site's", () => {
    expect(readFileSync(new URL("../lib/content-rules.mjs", import.meta.url), "utf8"))
      .toBe(readFileSync(new URL("../../scripts/content-rules.mjs", import.meta.url), "utf8"));
  });
});

describe("telegram initData", () => {
  const token = "123:abc";
  it("accepts a valid signature and rejects tampering and old data", () => {
    const now = Date.now();
    const data = signInitData({ auth_date: String(Math.floor(now / 1000)), user: JSON.stringify({ id: 42, first_name: "Dina" }) }, token);
    expect(verifyInitData(data, token, 3600, now)?.id).toBe(42);
    expect(verifyInitData(data.replace("42", "43"), token, 3600, now)).toBeNull();
    expect(verifyInitData(data, "other", 3600, now)).toBeNull();
    expect(verifyInitData(data, token, 3600, now + 2 * 3600 * 1000)).toBeNull();
  });
});

describe("content edits", () => {
  it("changes an existing text and remembers the old value", () => {
    const c = load();
    const op = applyOp(c, { kind: "set", file: "texts.json", path: ["contact.hours.val", "ru"], value: "Пн — Пт: 9:00 — 18:00" });
    expect(op.kind === "set" && op.old).toContain("10:00");
    expect((c["texts.json"] as any)["contact.hours.val"].ru).toBe("Пн — Пт: 9:00 — 18:00");
  });

  it("refuses new keys, non-text values and other files", () => {
    const c = load();
    expect(() => applyOp(c, { kind: "set", file: "texts.json", path: ["new.key", "ru"], value: "x" })).toThrow(EditError);
    expect(() => applyOp(c, { kind: "set", file: "texts.json", path: ["hero.desc"], value: "x" })).toThrow(EditError);
    expect(() => applyOp(c, { kind: "set", file: "legal.ts" as any, path: ["a"], value: "x" })).toThrow(EditError);
  });

  it("validation blocks forbidden services", () => {
    const c = load();
    applyOp(c, { kind: "set", file: "texts.json", path: ["hero.desc", "pl"], value: "Oferujemy konsultacje podatkowe" });
    expect(validate(c).join()).toMatch(/consultations/);
  });

  it("rollback restores texts and FAQ", () => {
    const original = load(), c = load();
    const applied = applyAll(c, [
      { kind: "set", file: "contacts.json", path: ["email"], value: "biuro@finbizcentrum.pl" },
      { kind: "faq_add", item: { q: { pl: "P?", ru: "В?", en: "Q?" }, a: { pl: "O", ru: "О", en: "A" } } },
      { kind: "faq_remove", index: 0 },
    ]);
    const undo = resolveFaqRemovals(c, inverse(applied));
    applyAll(c, undo);
    expect((c["contacts.json"] as any).email).toBe((original["contacts.json"] as any).email);
    expect((c["faq.json"] as any[]).map((i) => i.q.pl).sort()).toEqual((original["faq.json"] as any[]).map((i) => i.q.pl).sort());
  });
});

describe("limits and settings", () => {
  let store: MemoryStore;
  beforeEach(() => { store = new MemoryStore(); });
  it("stops a client after the daily request limit, not the superadmin", async () => {
    const s = { ...DEFAULT_SETTINGS, limits: { requestsPerDay: 2, tokensPerMonth: 1000 } };
    await takeRequest(store, "dina", "client", s); await takeRequest(store, "dina", "client", s);
    await expect(takeRequest(store, "dina", "client", s)).rejects.toThrow(LimitError);
    await takeRequest(store, "alex", "superadmin", s);
  });
  it("stops a client after the monthly token budget", async () => {
    const s = { ...DEFAULT_SETTINGS, limits: { requestsPerDay: 100, tokensPerMonth: 1000 } };
    await addTokens(store, "dina", 1500);
    await expect(takeRequest(store, "dina", "client", s)).rejects.toThrow(LimitError);
  });
  it("superadmin settings are clamped and models whitelisted", () => {
    const s = sanitizeSettings({ model: "gpt-x", maxTokens: 999999, limits: { requestsPerDay: -5, tokensPerMonth: 10 } }, DEFAULT_SETTINGS);
    expect(s.model).toBe(DEFAULT_SETTINGS.model); expect(s.maxTokens).toBe(4096); expect(s.limits.requestsPerDay).toBe(0);
  });
});

describe("login", () => {
  it("needs the right password AND the user's own Telegram account; locks after 5 failures", async () => {
    process.env.SESSION_SECRET = "x".repeat(40);
    const store = new MemoryStore();
    await saveUser(store, { login: "dina", name: "Дина", role: "client", telegramId: 42, passwordHash: await hashPassword("correct-horse") });
    const u = await checkLogin(store, "dina", "correct-horse", 42);
    expect((await verifyToken(await issueToken(u), store)).role).toBe("client");
    await expect(checkLogin(store, "dina", "correct-horse", 99)).rejects.toThrow(AuthError);
    for (let i = 0; i < 5; i++) await checkLogin(store, "dina", "bad", 42).catch(() => undefined);
    await expect(checkLogin(store, "dina", "correct-horse", 42)).rejects.toThrow(/Слишком много/);
  });
});

describe("claude tool loop", () => {
  it("runs tools, counts tokens and stops at text", async () => {
    const replies = [
      { content: [{ type: "tool_use", id: "t1", name: "find_text", input: { query: "часы" } }], stop_reason: "tool_use", usage: { input_tokens: 100, output_tokens: 20 } },
      { content: [{ type: "text", text: "Поменяла часы." }], stop_reason: "end_turn", usage: { input_tokens: 150, output_tokens: 10 } },
    ];
    const calls: string[] = [];
    const fetchImpl = (async () => new Response(JSON.stringify(replies.shift()))) as unknown as typeof fetch;
    const r = await runClaude({ settings: DEFAULT_SETTINGS, system: "s", history: [{ role: "user", content: "hi" }], tools: [],
      runTool: async (n) => { calls.push(n); return "ok"; }, fetchImpl, apiKey: "k" });
    expect(calls).toEqual(["find_text"]); expect(r.reply).toBe("Поменяла часы."); expect(r.tokens).toBe(280);
  });
});

describe("preview link", () => {
  it("is taken from Vercel's PR check", async () => {
    const { previewUrl } = await import("../lib/github");
    const orig = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({ check_runs: [
      { name: "build", output: { summary: "" } },
      { name: "Vercel Preview Comments", output: { summary: "[Go](https://vercel.live/open-feedback/dinavolkovich-accounting-git-content-dina-abc-alexs-projects-86d525b6.vercel.app?via=x)" } },
    ] }))) as unknown as typeof fetch;
    try { expect(await previewUrl("content/dina-1", "sha")).toBe("https://dinavolkovich-accounting-git-content-dina-abc-alexs-projects-86d525b6.vercel.app"); }
    finally { globalThis.fetch = orig; }
  });
});
