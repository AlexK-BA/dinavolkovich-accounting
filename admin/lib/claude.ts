import type { Settings } from "./settings";

/** Claude Messages API with a tool loop. Only the tools defined in chat.ts can be called. */
export interface ToolDef { name: string; description: string; input_schema: Record<string, unknown> }
export type ToolRunner = (name: string, input: any) => Promise<string>;
export interface Msg { role: "user" | "assistant"; content: any }

export async function runClaude(opts: {
  settings: Settings; system: string; history: Msg[]; tools: ToolDef[]; runTool: ToolRunner;
  fetchImpl?: typeof fetch; apiKey?: string;
}): Promise<{ reply: string; messages: Msg[]; tokens: number }> {
  const f = opts.fetchImpl ?? fetch;
  const messages: Msg[] = [...opts.history];
  let tokens = 0;
  for (let round = 0; round <= opts.settings.maxToolRounds; round++) {
    const res = await f("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": opts.apiKey ?? process.env.ANTHROPIC_API_KEY ?? "",
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: opts.settings.model, max_tokens: opts.settings.maxTokens, system: opts.system, tools: opts.tools, messages }),
    });
    if (!res.ok) throw new Error(`Claude API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = (await res.json()) as { content: any[]; stop_reason: string; usage?: { input_tokens: number; output_tokens: number } };
    tokens += (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0);
    messages.push({ role: "assistant", content: data.content });
    const calls = data.content.filter((b) => b.type === "tool_use");
    if (data.stop_reason !== "tool_use" || !calls.length) {
      const reply = data.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
      return { reply, messages, tokens };
    }
    const results = [];
    for (const c of calls) {
      let text: string, isError = false;
      try { text = await opts.runTool(c.name, c.input); } catch (e) { text = (e as Error).message; isError = true; }
      results.push({ type: "tool_result", tool_use_id: c.id, content: text, is_error: isError });
    }
    messages.push({ role: "user", content: results });
  }
  return { reply: "Запрос получился слишком сложным. Попробуйте разбить его на несколько простых.", messages, tokens };
}
