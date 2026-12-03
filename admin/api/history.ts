import { handler, json, requireSession, requireProject } from "../lib/http";
import { getStore } from "../lib/store";
import { getSettings } from "../lib/settings";
import { inverse, resolveRemovals, applyAll, EditError } from "../lib/content";
import { loadDraft, makePreview, historyKey, type HistoryEntry } from "../lib/draft";

/** Published changes of a project (newest first). */
export const GET = handler(async (req) => {
  const u = await requireSession(req);
  const { project } = await requireProject(u, new URL(req.url).searchParams.get("project"));
  const list = await getStore().lrange<HistoryEntry>(historyKey(project.id), 0, 49);
  return json(list.map(({ ops: _ops, ...rest }) => rest));
});

/** Rollback: a draft that restores the previous texts, opened as a preview. Publishing it is a separate step. */
export const POST = handler(async (req) => {
  const u = await requireSession(req);
  const { id, project: projectId } = (await req.json()) as { id?: string; project?: string };
  const { project, provider } = await requireProject(u, projectId);
  const store = getStore();
  const entry = (await store.lrange<HistoryEntry>(historyKey(project.id), 0, 499)).find((e) => e.id === id);
  if (!entry) throw new EditError("Изменение не найдено.");
  if (u.role !== "superadmin" && entry.login !== u.login) throw new EditError("Откатить можно только свои изменения.");
  if ((await loadDraft(store, u.login, project.id)).ops.length) throw new EditError("Сначала опубликуйте или отмените текущие правки.");
  const { content } = await provider.load();
  const ops = resolveRemovals(content, inverse(entry.ops));
  applyAll(structuredClone(content), ops, provider.lists); // fails early if texts changed again since
  const draft = await makePreview(store, await getSettings(store), u, project, provider,
    { ops, requests: [`Откат изменения от ${entry.at.slice(0, 10)} (${entry.by})`], rollbackOf: entry.id });
  return json({ ok: true, pr: draft.preview?.url ?? null });
});
