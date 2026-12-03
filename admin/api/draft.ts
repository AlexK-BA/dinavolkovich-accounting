import { handler, json, requireSession } from "../lib/http";
import { getStore } from "../lib/store";
import { describe } from "../lib/content";
import { loadDraft, makePreview, cancelDraft, publishDraft } from "../lib/draft";
import { checksState, getPr, previewUrl } from "../lib/github";
import { getUsage } from "../lib/limits";
import { getSettings } from "../lib/settings";

/** Current draft: list of changes, preview link and whether it can be published. */
export const GET = handler(async (req) => {
  const u = await requireSession(req);
  const store = getStore();
  const d = await loadDraft(store, u.login);
  let preview: string | null = null, checks: string | null = null;
  if (d.pr && d.branch) {
    const head = (await getPr(d.pr.number)).headSha;
    preview = await previewUrl(d.branch, head).catch(() => null);
    checks = await checksState(head).catch(() => null);
  }
  const [usage, settings] = await Promise.all([getUsage(store, u.login), getSettings(store)]);
  return json({ changes: d.ops.map(describe), pr: d.pr?.url ?? null, preview, checks, rollbackOf: d.rollbackOf ?? null,
    usage, limits: u.role === "superadmin" ? null : settings.limits });
});

/** action: preview | cancel | publish */
export const POST = handler(async (req) => {
  const u = await requireSession(req);
  const store = getStore();
  const { action } = (await req.json()) as { action?: string };
  const d = await loadDraft(store, u.login);
  if (action === "preview") { const n = await makePreview(store, u, d); return json({ ok: true, pr: n.pr?.url }); }
  if (action === "cancel") { await cancelDraft(store, u, d); return json({ ok: true }); }
  if (action === "publish") { const e = await publishDraft(store, u, d); return json({ ok: true, id: e.id }); }
  return json({ error: "Неизвестное действие." }, 400);
});
