import { handler, json, requireSession } from "../lib/http";
import { getStore } from "../lib/store";
import { getSettings } from "../lib/settings";
import { takeRequest, addTokens } from "../lib/limits";
import { applyOp, describe, CONTENT_FILES, EditError, type ContentFile, type Op } from "../lib/content";
import { loadDraft, saveDraft, draftContent } from "../lib/draft";
import { closePr } from "../lib/github";
import { runClaude, type Msg, type ToolDef } from "../lib/claude";
import { sendMessage } from "../lib/telegram";

const SYSTEM = `Ты помощник, который правит тексты сайта бухгалтерского бюро FINBIZ CENTRUM (finbizcentrum.pl).
Сайт на трёх языках: польский (pl), русский (ru), английский (en).
Правила:
- Ты меняешь ТОЛЬКО тексты и контакты через инструменты. Код, дизайн, цвета, фото, структуру страниц и новые функции ты не меняешь: для этого вызывай request_feature, и запрос уйдёт команде.
- Меняя текст на одном языке, сразу обнови тот же текст на двух других, если пользователь не попросил иначе. Переводи естественно, без канцелярита.
- Бюро НЕ оказывает налоговых консультаций (doradztwo podatkowe), юридических услуг, помощи с легализацией и регистрации фирм. Не добавляй такие формулировки, даже если просят: объясни, что это запрещено.
- Сначала найди нужный текст (find_text или get_content), потом меняй. Не выдумывай пути.
- Отвечай коротко и по-русски: что изменил. Напомни, что изменения видны после «Превью», а на сайт попадут только после «Опубликовать».`;

const TOOLS: ToolDef[] = [
  { name: "find_text", description: "Найти тексты сайта по слову или фразе (на любом языке). Возвращает файл, путь и текущее значение.",
    input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "get_content", description: `Получить целиком один файл контента: ${CONTENT_FILES.join(", ")}.`,
    input_schema: { type: "object", properties: { file: { type: "string", enum: [...CONTENT_FILES] } }, required: ["file"] } },
  { name: "set_text", description: "Заменить существующий текст. path — путь внутри файла, например [\"hero.desc\",\"ru\"] в texts.json или [\"pl\",\"items\",\"jdg\",0] в services.json.",
    input_schema: { type: "object", properties: { file: { type: "string", enum: [...CONTENT_FILES] }, path: { type: "array", items: { type: ["string", "integer"] } }, value: { type: "string" } }, required: ["file", "path", "value"] } },
  { name: "add_faq", description: "Добавить вопрос в FAQ на трёх языках.",
    input_schema: { type: "object", properties: { q: { type: "object", properties: { pl: { type: "string" }, ru: { type: "string" }, en: { type: "string" } }, required: ["pl", "ru", "en"] }, a: { type: "object", properties: { pl: { type: "string" }, ru: { type: "string" }, en: { type: "string" } }, required: ["pl", "ru", "en"] } }, required: ["q", "a"] } },
  { name: "remove_faq", description: "Удалить вопрос из FAQ по номеру (с нуля).",
    input_schema: { type: "object", properties: { index: { type: "integer" } }, required: ["index"] } },
  { name: "request_feature", description: "Передать команде запрос на то, что нельзя сделать через тексты: дизайн, фото, цвета, новые страницы, функции.",
    input_schema: { type: "object", properties: { description: { type: "string" } }, required: ["description"] } },
];

function find(content: Record<string, unknown>, query: string) {
  const q = query.toLowerCase(), out: string[] = [];
  const walk = (file: string, v: unknown, path: (string | number)[]) => {
    if (typeof v === "string") { if (v.toLowerCase().includes(q) || path.join(".").toLowerCase().includes(q)) out.push(`${file} ${JSON.stringify(path)}: ${v.slice(0, 200)}`); }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(file, x, [...path, i]));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(file, x, [...path, k]);
  };
  for (const [f, v] of Object.entries(content)) walk(f, v, []);
  return out.slice(0, 30).join("\n") || "Ничего не найдено.";
}

export const POST = handler(async (req) => {
  const u = await requireSession(req);
  const store = getStore();
  const settings = await getSettings(store);
  if (!settings.enabled && u.role !== "superadmin") return json({ error: "Редактирование временно отключено." }, 503);
  const { message } = (await req.json()) as { message?: string };
  if (!message?.trim() || message.length > 2000) return json({ error: "Пустое или слишком длинное сообщение." }, 400);
  await takeRequest(store, u.login, u.role, settings);

  let draft = await loadDraft(store, u.login);
  const { content, applied } = await draftContent(draft);
  draft.ops = applied;
  const newOps: Op[] = [];

  const runTool = async (name: string, input: any): Promise<string> => {
    if (name === "find_text") return find(content, String(input.query ?? ""));
    if (name === "get_content") {
      if (!CONTENT_FILES.includes(input.file)) throw new EditError("Нет такого файла.");
      return JSON.stringify(content[input.file as ContentFile]);
    }
    if (name === "request_feature") {
      const text = String(input.description ?? "").slice(0, 1000);
      await store.lpush("requests", { at: new Date().toISOString(), by: u.name, login: u.login, text }, 300);
      const admin = process.env.SUPERADMIN_TELEGRAM_ID;
      if (admin) await sendMessage(admin, `Запрос от ${u.name} (не контент):\n${text}`);
      return "Запрос передан команде.";
    }
    let op: Op;
    if (name === "set_text") op = { kind: "set", file: input.file, path: input.path, value: input.value };
    else if (name === "add_faq") op = { kind: "faq_add", item: { q: input.q, a: input.a } };
    else if (name === "remove_faq") op = { kind: "faq_remove", index: Number(input.index) };
    else throw new EditError("Неизвестный инструмент.");
    const done = applyOp(content, op);
    newOps.push(done);
    return `Готово: ${describe(done)}`;
  };

  const history = ((await store.get<Msg[]>(`chat:${u.login}`)) ?? []).slice(-12);
  const result = await runClaude({ settings, system: SYSTEM, history: [...history, { role: "user", content: message }], tools: TOOLS, runTool });
  await addTokens(store, u.login, result.tokens);

  if (newOps.length) {
    if (draft.pr && draft.branch) { await closePr(draft.pr.number, draft.branch); draft = { ...draft, pr: undefined, branch: undefined }; }
    draft.ops = [...draft.ops, ...newOps];
    draft.requests = [...draft.requests, message].slice(-20);
    await saveDraft(store, u.login, draft);
  }
  await store.set(`chat:${u.login}`, [...history, { role: "user", content: message }, { role: "assistant", content: result.reply || "Готово." }].slice(-12));
  return json({ reply: result.reply, changes: draft.ops.map(describe), previewReset: newOps.length > 0 });
});
