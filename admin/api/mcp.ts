import { json, requireSession, requireProject } from "../lib/http";
import { getStore } from "../lib/store";
import { getSettings } from "../lib/settings";
import { getProjects } from "../lib/projects";
import { canEdit, AuthError } from "../lib/auth";
import { describe, type Op } from "../lib/content";
import { loadDraft, saveDraft, draftContent, makePreview, cancelDraft, publishDraft } from "../lib/draft";
import { CONTENT_TOOLS, runContentTool } from "../lib/tools";
import { beforeStatus, LimitError } from "../lib/guards";

/**
 * MCP server (Streamable HTTP, JSON responses) exposing the same content tools to any agent:
 * Claude Desktop/Code, our own CRM agents, etc. Auth: Bearer API token (cb_...) issued by the superadmin.
 * The calling agent pays for its own LLM; our limits on previews/publishes/status still apply.
 */
const withProject = (t: (typeof CONTENT_TOOLS)[number]) => ({
  name: t.name, description: t.description,
  inputSchema: { ...t.input_schema, properties: { project: { type: "string" }, ...(t.input_schema as any).properties }, required: ["project", ...((t.input_schema as any).required ?? [])] },
});
const P = { type: "object", properties: { project: { type: "string" } }, required: ["project"] };
const TOOLS = [
  { name: "list_projects", description: "Проекты, которые можно править.", inputSchema: { type: "object", properties: {} } },
  { name: "project_guide", description: "Как устроен контент проекта: файлы, пути, языки, списки.", inputSchema: P },
  ...CONTENT_TOOLS.map(withProject),
  { name: "show_draft", description: "Неопубликованные правки, ссылка на превью и статус проверок.", inputSchema: P },
  { name: "preview", description: "Сделать превью черновика (ветка + PR или список изменений).", inputSchema: P },
  { name: "publish", description: "Опубликовать черновик после успешных проверок.", inputSchema: P },
  { name: "cancel", description: "Отменить все неопубликованные правки.", inputSchema: P },
];

const rpc = (id: unknown, result: unknown) => json({ jsonrpc: "2.0", id, result });
const rpcErr = (id: unknown, code: number, message: string) => json({ jsonrpc: "2.0", id, error: { code, message } });
const text = (id: unknown, t: string, isError = false) => rpc(id, { content: [{ type: "text", text: t }], isError });

export async function POST(req: Request) {
  let msg: any;
  try { msg = await req.json(); } catch { return rpcErr(null, -32700, "Parse error"); }
  if (Array.isArray(msg)) return rpcErr(null, -32600, "Batches are not supported");
  const { id, method, params } = msg ?? {};
  if (method === "initialize") return rpc(id, { protocolVersion: params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "content-bot", version: "0.2.0" } });
  if (method?.startsWith("notifications/")) return new Response(null, { status: 202 });
  if (method === "ping") return rpc(id, {});

  let u;
  try { u = await requireSession(req); } catch (e) { return rpcErr(id, -32001, (e as Error).message); }
  if (method === "tools/list") return rpc(id, { tools: TOOLS });
  if (method !== "tools/call") return rpcErr(id, -32601, "Method not found");

  const name = String(params?.name ?? ""), args = params?.arguments ?? {};
  const store = getStore();
  try {
    if (name === "list_projects") {
      const ps = Object.values(await getProjects(store)).filter((p) => canEdit(u, p.id)).map((p) => `${p.id}: ${p.name} (${p.provider.kind})`);
      return text(id, ps.join("\n") || "Нет доступных проектов.");
    }
    const { project, provider } = await requireProject(u, args.project);
    await beforeStatus(store, u.login); // caps tool calls per minute (each one reads the content source)
    if (name === "project_guide") return text(id, provider.guide);
    const settings = await getSettings(store);
    if (!settings.enabled && u.role !== "superadmin") return text(id, "Редактирование временно отключено.", true);
    let draft = await loadDraft(store, u.login, project.id);
    if (name === "show_draft") {
      const st = draft.preview ? await provider.previewStatus(draft.preview).catch(() => null) : null;
      return text(id, [draft.ops.map(describe).join("\n") || "Правок нет.", draft.preview?.url ? `PR: ${draft.preview.url}` : "", st?.previewUrl ? `Превью: ${st.previewUrl}` : "", st ? `Проверки: ${st.checks}` : ""].filter(Boolean).join("\n"));
    }
    if (name === "preview") { const d = await makePreview(store, settings, u, project, provider, draft); return text(id, `Превью готовится. ${d.preview?.url ?? ""}`); }
    if (name === "publish") { const e = await publishDraft(store, settings, u, project, provider, draft); return text(id, `Опубликовано: ${e.id}`); }
    if (name === "cancel") { await cancelDraft(store, u, project, provider, draft); return text(id, "Правки отменены."); }

    const { content, applied } = await draftContent(provider, draft);
    draft.ops = applied;
    const newOps: Op[] = [];
    const out = runContentTool(provider, content, newOps, name, args);
    if (newOps.length) {
      if (draft.preview) { await provider.cancel(draft.preview); draft = { ...draft, preview: undefined }; }
      draft.ops = [...draft.ops, ...newOps];
      draft.requests = [...draft.requests, `MCP: ${name} ${JSON.stringify(args).slice(0, 300)}`].slice(-20);
      await saveDraft(store, u.login, project.id, draft);
    }
    return text(id, out);
  } catch (e) {
    if (e instanceof AuthError || e instanceof LimitError) return text(id, e.message, true);
    return text(id, (e as Error).message, true);
  }
}
