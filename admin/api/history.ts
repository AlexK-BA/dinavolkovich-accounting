import { handler, json, requireSession } from "../lib/http";
import { getStore } from "../lib/store";
import { inverse, resolveFaqRemovals, applyAll, EditError } from "../lib/content";
import { loadDraft, saveDraft, makePreview, type HistoryEntry } from "../lib/draft";
import * as gh from "../lib/github";

/** Published changes (newest first). Every entry is a commit in the site repository. */
export const GET = handler(async (req) => {
  await requireSession(req);
  const list = await getStore().lrange<HistoryEntry>("history", 0, 49);
  return json(list.map(({ ops: _ops, ...rest }) => rest));
});

/** Rollback: builds a draft that restores the previous texts, then opens a preview. Publishing it is a separate step. */
export const POST = handler(async (req) => {
  const u = await requireSession(req);
  const store = getStore();
  const { id } = (await req.json()) as { id?: string };
  const entry = (await store.lrange<HistoryEntry>("history", 0, 499)).find((e) => e.id === id);
  if (!entry) throw new EditError("Изменение не найдено.");
  if (u.role !== "superadmin" && entry.login !== u.login) throw new EditError("Откатить можно только свои изменения.");
  const current = await loadDraft(store, u.login);
  if (current.ops.length) throw new EditError("Сначала опубликуйте или отмените текущие правки.");
  const content = await gh.readContent(await gh.mainSha());
  const ops = resolveFaqRemovals(content, inverse(entry.ops));
  applyAll(content, ops); // fails early if the texts were changed again since
  const draft = await makePreview(store, u, { ops, requests: [`Откат изменения от ${entry.at.slice(0, 10)} (${entry.by})`], rollbackOf: entry.id });
  await saveDraft(store, u.login, draft);
  return json({ ok: true, pr: draft.pr?.url });
});
