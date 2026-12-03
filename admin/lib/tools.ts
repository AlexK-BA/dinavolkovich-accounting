import type { ToolDef } from "./claude";
import { applyOp, describe, findText, EditError, type Content, type Op } from "./content";
import type { ContentProvider } from "./providers/types";

/** Content tools, shared by the Telegram chat (Claude) and the MCP endpoint (any agent). */
export const CONTENT_TOOLS: ToolDef[] = [
  { name: "find_text", description: "Найти тексты сайта по слову или фразе. Возвращает файл, путь и текущее значение.",
    input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "get_content", description: "Получить целиком один файл/страницу контента.",
    input_schema: { type: "object", properties: { file: { type: "string" } }, required: ["file"] } },
  { name: "set_text", description: "Заменить существующий текст. path — путь внутри файла, например [\"hero.desc\",\"ru\"].",
    input_schema: { type: "object", properties: { file: { type: "string" }, path: { type: "array", items: { type: ["string", "integer"] } }, value: { type: "string" } }, required: ["file", "path", "value"] } },
  { name: "add_list_item", description: "Добавить элемент в разрешённый список (например FAQ). Элемент должен иметь ту же структуру и все языки, что и существующие.",
    input_schema: { type: "object", properties: { file: { type: "string" }, path: { type: "array", items: { type: ["string", "integer"] } }, item: {} }, required: ["file", "path", "item"] } },
  { name: "remove_list_item", description: "Удалить элемент разрешённого списка по номеру (с нуля).",
    input_schema: { type: "object", properties: { file: { type: "string" }, path: { type: "array", items: { type: ["string", "integer"] } }, index: { type: "integer" } }, required: ["file", "path", "index"] } },
];

export const REQUEST_TOOL: ToolDef = { name: "request_feature", description: "Передать команде запрос на то, что нельзя сделать текстом: дизайн, фото, цвета, новые страницы, функции.",
  input_schema: { type: "object", properties: { description: { type: "string" } }, required: ["description"] } };

const MAX_TOOL_OUTPUT = 12_000; // keeps tool results (and so input tokens) bounded

/** Runs a content tool on `content`; edits are applied in place and appended to `ops`. */
export function runContentTool(p: ContentProvider, content: Content, ops: Op[], name: string, input: any): string {
  if (name === "find_text") return findText(content, String(input?.query ?? "")).slice(0, MAX_TOOL_OUTPUT);
  if (name === "get_content") {
    if (!(String(input?.file) in content)) throw new EditError(`Нет такого файла. Есть: ${Object.keys(content).join(", ")}`);
    const out = JSON.stringify(content[String(input.file)]);
    return out.length > MAX_TOOL_OUTPUT ? out.slice(0, MAX_TOOL_OUTPUT) + "… (обрезано — используй find_text)" : out;
  }
  let op: Op;
  if (name === "set_text") op = { kind: "set", file: String(input?.file), path: input?.path, value: input?.value };
  else if (name === "add_list_item") op = { kind: "list_add", file: String(input?.file), path: input?.path ?? [], item: input?.item };
  else if (name === "remove_list_item") op = { kind: "list_remove", file: String(input?.file), path: input?.path ?? [], index: Number(input?.index) };
  else throw new EditError("Неизвестный инструмент.");
  const done = applyOp(content, op, p.lists);
  ops.push(done);
  return `Готово: ${describe(done)}`;
}

export const systemPrompt = (projectName: string, guide: string) => `Ты помощник, который правит тексты сайта ${projectName}.
${guide}
Правила:
- Ты меняешь ТОЛЬКО тексты через инструменты. Код, дизайн, цвета, фото, структуру страниц и новые функции не меняешь: для этого вызывай request_feature, запрос уйдёт команде.
- Сначала найди нужный текст (find_text), потом меняй. Не выдумывай пути.
- Если пользователь не сказал, на каких языках менять, — меняй во всех языковых версиях одинаково по смыслу и переводи естественно. Если сказал «только на русском» — меняй только его.
- Правила проекта (запрещённые формулировки и т. п.) проверяются автоматически; если правка их нарушает, объясни это и не пытайся обойти.
- Отвечай коротко, на языке пользователя: что изменил. Напомни, что изменения видны после «Превью», а на сайт попадут только после «Опубликовать».`;
