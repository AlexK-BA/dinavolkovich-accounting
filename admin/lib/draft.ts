import type { Store } from "./store";
import type { Session } from "./auth";
import { applyAll, describe, validate, EditError, type Content, type Op } from "./content";
import * as gh from "./github";
import { sendMessage } from "./telegram";

/** Unpublished changes of one user. Ops are replayed on the latest site, so parallel code changes are never overwritten. */
export interface Draft {
  ops: Op[];
  requests: string[];
  branch?: string;
  pr?: { number: number; url: string };
  rollbackOf?: string;
}
export interface HistoryEntry { id: string; at: string; by: string; login: string; pr: string; ops: Op[]; summary: string[]; rollbackOf?: string }

export const emptyDraft = (): Draft => ({ ops: [], requests: [] });
export const loadDraft = async (s: Store, login: string) => (await s.get<Draft>(`draft:${login}`)) ?? emptyDraft();
export const saveDraft = (s: Store, login: string, d: Draft) => s.set(`draft:${login}`, d);

/** Latest site content with this draft applied. */
export async function draftContent(d: Draft): Promise<{ base: string; content: Content; applied: Op[] }> {
  const base = await gh.mainSha();
  const content = await gh.readContent(base);
  const applied = applyAll(content, d.ops);
  return { base, content, applied };
}

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
const trailers = (u: Session) => `Requested-by: ${u.name} (telegram ${u.tid})\nVia: finbiz-admin chat`;

/** Commits the draft to its own branch and opens a pull request; Vercel builds a preview for it. */
export async function makePreview(store: Store, u: Session, d: Draft): Promise<Draft> {
  if (!d.ops.length) throw new EditError("Пока нет правок для превью.");
  if (d.pr) return d;
  const { base, content, applied } = await draftContent(d);
  const problems = validate(content);
  if (problems.length) throw new EditError(`Правки не прошли проверку:\n${problems.join("\n")}`);
  const summary = applied.map(describe);
  const branch = `content/${u.login}-${stamp()}`;
  const title = d.rollbackOf ? `Откат правок ${d.rollbackOf.slice(0, 7)}` : `Правки контента от ${u.name}`;
  await gh.commitContent(branch, base, content, `content: ${title}\n\n${summary.map((s) => `- ${s}`).join("\n")}\n\n${trailers(u)}`,
    { name: `${u.name} (via FinBiz admin)`, email: "admin-bot@finbizcentrum.pl" });
  const body = [`**Кто:** ${u.name} (Telegram ${u.tid}), через чат-админку`, `**Когда:** ${new Date().toISOString()}`, "",
    "**Запросы:**", ...d.requests.map((r) => `> ${r}`), "", "**Изменения:**", ...summary.map((s) => `- ${s}`)].join("\n");
  const pr = await gh.openPr(branch, title, body);
  const next = { ...d, ops: applied, branch, pr };
  await saveDraft(store, u.login, next);
  return next;
}

export async function cancelDraft(store: Store, u: Session, d: Draft) {
  if (d.pr && d.branch) await gh.closePr(d.pr.number, d.branch);
  await saveDraft(store, u.login, emptyDraft());
  await store.del(`chat:${u.login}`);
}

/** Merges the pull request after the site build and tests passed; records who published what. */
export async function publishDraft(store: Store, u: Session, d: Draft): Promise<HistoryEntry> {
  if (!d.pr || !d.branch) throw new EditError("Сначала сделайте превью.");
  const pr = await gh.getPr(d.pr.number);
  if (pr.merged || pr.state !== "open") throw new EditError("Это превью уже закрыто. Отмените правки и начните заново.");
  const checks = await gh.checksState(pr.headSha);
  if (checks === "pending") throw new EditError("Сайт ещё проверяется. Подождите минуту и нажмите снова.");
  if (checks === "failed") throw new EditError("Проверка сайта не прошла. Отмените правки или напишите Алексу.");
  const summary = d.ops.map(describe);
  const sha = await gh.mergePr(d.pr.number, pr.headSha, `content: правки от ${u.name} (#${d.pr.number})`,
    `${summary.map((s) => `- ${s}`).join("\n")}\n\n${trailers(u)}`);
  const entry: HistoryEntry = { id: sha, at: new Date().toISOString(), by: u.name, login: u.login, pr: d.pr.url, ops: d.ops, summary, rollbackOf: d.rollbackOf };
  await store.lpush("history", entry, 500);
  await saveDraft(store, u.login, emptyDraft());
  await store.del(`chat:${u.login}`);
  const admin = process.env.SUPERADMIN_TELEGRAM_ID;
  if (admin && u.role !== "superadmin") await sendMessage(admin, `${u.name} опубликовала правки на сайте:\n${summary.join("\n")}\n${d.pr.url}`);
  return entry;
}
