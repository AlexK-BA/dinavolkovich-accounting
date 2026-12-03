import { handler, json, requireSession, requireProject } from "../lib/http";
import { getStore } from "../lib/store";
import { getSettings } from "../lib/settings";
import { beforeChat, afterChat } from "../lib/guards";
import { describe, type Op } from "../lib/content";
import { loadDraft, saveDraft, draftContent, chatKey } from "../lib/draft";
import { runClaude, type Msg } from "../lib/claude";
import { CONTENT_TOOLS, REQUEST_TOOL, runContentTool, systemPrompt } from "../lib/tools";
import { sendMessage } from "../lib/telegram";

export const POST = handler(async (req) => {
  const u = await requireSession(req);
  const { message, project: projectId } = (await req.json()) as { message?: string; project?: string };
  const { project, provider } = await requireProject(u, projectId);
  const store = getStore();
  const settings = await getSettings(store);
  if (!settings.enabled && u.role !== "superadmin") return json({ error: "Редактирование временно отключено." }, 503);
  if (!message?.trim() || message.length > 2000) return json({ error: "Пустое или слишком длинное сообщение." }, 400);

  await beforeChat(store, u.login, u.role, settings);
  let tokens = 0;
  try {
    let draft = await loadDraft(store, u.login, project.id);
    const { content, applied } = await draftContent(provider, draft);
    draft.ops = applied;
    const newOps: Op[] = [];

    const runTool = async (name: string, input: any): Promise<string> => {
      if (name === "request_feature") {
        const text = String(input?.description ?? "").slice(0, 1000);
        await store.lpush("requests", { at: new Date().toISOString(), by: u.name, login: u.login, project: project.id, text }, 300);
        const admin = project.notifyTelegramId ?? process.env.SUPERADMIN_TELEGRAM_ID;
        if (admin) await sendMessage(admin, `Запрос от ${u.name} (${project.name}, не контент):\n${text}`);
        return "Запрос передан команде.";
      }
      return runContentTool(provider, content, newOps, name, input);
    };

    const history = ((await store.get<Msg[]>(chatKey(u.login, project.id))) ?? []).slice(-12);
    const result = await runClaude({ settings, system: systemPrompt(project.name, provider.guide),
      history: [...history, { role: "user", content: message }], tools: [...CONTENT_TOOLS, REQUEST_TOOL], runTool });
    tokens = result.tokens;

    if (newOps.length) {
      if (draft.preview) { await provider.cancel(draft.preview); draft = { ...draft, preview: undefined }; }
      draft.ops = [...draft.ops, ...newOps];
      draft.requests = [...draft.requests, message].slice(-20);
      await saveDraft(store, u.login, project.id, draft);
    }
    await store.set(chatKey(u.login, project.id), [...history, { role: "user", content: message }, { role: "assistant", content: result.reply || "Готово." }].slice(-12));
    return json({ reply: result.reply, changes: draft.ops.map(describe), previewReset: newOps.length > 0 });
  } finally {
    await afterChat(store, u.login, tokens, settings);
  }
});
