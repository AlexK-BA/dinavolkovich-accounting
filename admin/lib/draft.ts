import type { Store } from "./store";
import type { Session } from "./auth";
import type { Settings } from "./settings";
import { applyAll, describe, EditError, type Content, type Op } from "./content";
import type { ContentProvider, PreviewRef } from "./providers/types";
import type { Project } from "./projects";
import { beforePreview, beforePublish, afterPublish } from "./guards";
import { sendMessage } from "./telegram";

/** Unpublished changes of one user in one project. Ops are replayed on the latest content, so parallel changes are not overwritten. */
export interface Draft { ops: Op[]; requests: string[]; preview?: PreviewRef; rollbackOf?: string }
export interface HistoryEntry { id: string; at: string; by: string; login: string; project: string; url?: string; ops: Op[]; summary: string[]; rollbackOf?: string }

export const emptyDraft = (): Draft => ({ ops: [], requests: [] });
const dkey = (login: string, project: string) => `draft:${project}:${login}`;
export const loadDraft = async (s: Store, login: string, project: string) => (await s.get<Draft>(dkey(login, project))) ?? emptyDraft();
export const saveDraft = (s: Store, login: string, project: string, d: Draft) => s.set(dkey(login, project), d);
export const chatKey = (login: string, project: string) => `chat:${project}:${login}`;
export const historyKey = (project: string) => `history:${project}`;

/** Latest content + this draft. */
export async function draftContent(p: ContentProvider, d: Draft): Promise<{ base: string; original: Content; content: Content; applied: Op[] }> {
  const { base, content: original } = await p.load();
  const content = structuredClone(original);
  const applied = applyAll(content, d.ops, p.lists);
  return { base, original, content, applied };
}

const actor = (u: Session) => ({ name: u.name, login: u.login, tid: u.tid });

export async function makePreview(store: Store, s: Settings, u: Session, project: Project, p: ContentProvider, d: Draft): Promise<Draft> {
  if (!d.ops.length) throw new EditError("Пока нет правок для превью.");
  if (d.preview) return d; // idempotent: pressing the button twice does not start a second build
  const { base, original, content, applied } = await draftContent(p, d);
  const problems = p.validate(content, original);
  if (problems.length) throw new EditError(`Правки не прошли проверку:\n${problems.slice(0, 10).join("\n")}`);
  await beforePreview(store, project.id, u.role, s);
  const summary = applied.map(describe);
  const preview = await p.createPreview(content, original, base, actor(u), summary, d.requests);
  const next = { ...d, ops: applied, preview };
  await saveDraft(store, u.login, project.id, next);
  return next;
}

export async function cancelDraft(store: Store, u: Session, project: Project, p: ContentProvider, d: Draft) {
  if (d.preview) await p.cancel(d.preview);
  await saveDraft(store, u.login, project.id, emptyDraft());
  await store.del(chatKey(u.login, project.id));
}

export async function publishDraft(store: Store, s: Settings, u: Session, project: Project, p: ContentProvider, d: Draft): Promise<HistoryEntry> {
  if (!d.preview) throw new EditError("Сначала сделайте превью.");
  await beforePublish(store, project.id, u.role, s);
  const summary = d.ops.map(describe);
  const res = await p.publish(d.preview, actor(u), summary);
  await afterPublish(store, project.id);
  const entry: HistoryEntry = { id: res.id, at: new Date().toISOString(), by: u.name, login: u.login, project: project.id, url: res.url ?? d.preview.url, ops: d.ops, summary, rollbackOf: d.rollbackOf };
  await store.lpush(historyKey(project.id), entry, 500);
  await saveDraft(store, u.login, project.id, emptyDraft());
  await store.del(chatKey(u.login, project.id));
  const admin = project.notifyTelegramId ?? process.env.SUPERADMIN_TELEGRAM_ID;
  if (admin && u.role !== "superadmin") await sendMessage(admin, `${u.name} опубликовал(а) правки на ${project.name}:\n${summary.join("\n")}${entry.url ? `\n${entry.url}` : ""}`);
  return entry;
}
