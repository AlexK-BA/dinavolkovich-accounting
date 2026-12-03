import { handler, json, requireSession, requireProject } from "../lib/http";
import { getStore } from "../lib/store";
import { describe } from "../lib/content";
import { loadDraft, makePreview, cancelDraft, publishDraft } from "../lib/draft";
import { beforeStatus, getUsage } from "../lib/guards";
import { getSettings } from "../lib/settings";

/** Current draft: list of changes, preview link and checks. Never calls the LLM. */
export const GET = handler(async (req) => {
  const u = await requireSession(req);
  const { project, provider } = await requireProject(u, new URL(req.url).searchParams.get("project"));
  const store = getStore();
  await beforeStatus(store, u.login);
  const d = await loadDraft(store, u.login, project.id);
  const status = d.preview ? await provider.previewStatus(d.preview).catch(() => null) : null;
  const [usage, settings] = await Promise.all([getUsage(store, u.login), getSettings(store)]);
  return json({ project: project.id, changes: d.ops.map(describe), pr: d.preview?.url ?? null, hasPreview: !!d.preview,
    preview: status?.previewUrl ?? null, checks: status?.checks ?? null, rollbackOf: d.rollbackOf ?? null,
    usage, limits: u.role === "superadmin" ? null : settings.limits });
});

/** action: preview | cancel | publish */
export const POST = handler(async (req) => {
  const u = await requireSession(req);
  const { action, project: projectId } = (await req.json()) as { action?: string; project?: string };
  const { project, provider } = await requireProject(u, projectId);
  const store = getStore();
  const settings = await getSettings(store);
  const d = await loadDraft(store, u.login, project.id);
  if (action === "preview") { const n = await makePreview(store, settings, u, project, provider, d); return json({ ok: true, pr: n.preview?.url ?? null }); }
  if (action === "cancel") { await cancelDraft(store, u, project, provider, d); return json({ ok: true }); }
  if (action === "publish") { const e = await publishDraft(store, settings, u, project, provider, d); return json({ ok: true, id: e.id }); }
  return json({ error: "Неизвестное действие." }, 400);
});
