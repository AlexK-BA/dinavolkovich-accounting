import type { Store } from "./store";

/** Runtime settings, changed by the superadmin in the app (no redeploy needed). */
export interface Settings {
  enabled: boolean;
  model: string;          // e.g. claude-sonnet-5-5 or claude-haiku-5-5
  maxTokens: number;      // cap per model response
  maxToolRounds: number;  // cap of tool calls per request
  limits: { requestsPerDay: number; tokensPerMonth: number };
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  model: "claude-sonnet-5-5",
  maxTokens: 1024,
  maxToolRounds: 6,
  limits: { requestsPerDay: 40, tokensPerMonth: 400_000 },
};

export const ALLOWED_MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"];

export async function getSettings(store: Store): Promise<Settings> {
  const s = await store.get<Partial<Settings>>("settings");
  return { ...DEFAULT_SETTINGS, ...s, limits: { ...DEFAULT_SETTINGS.limits, ...s?.limits } };
}

export function sanitizeSettings(input: Partial<Settings>, current: Settings): Settings {
  const n = (v: unknown, min: number, max: number, d: number) => {
    const x = Number(v); return Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : d;
  };
  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : current.enabled,
    model: input.model && ALLOWED_MODELS.includes(input.model) ? input.model : current.model,
    maxTokens: n(input.maxTokens, 256, 4096, current.maxTokens),
    maxToolRounds: n(input.maxToolRounds, 1, 12, current.maxToolRounds),
    limits: {
      requestsPerDay: n(input.limits?.requestsPerDay, 0, 1000, current.limits.requestsPerDay),
      tokensPerMonth: n(input.limits?.tokensPerMonth, 0, 20_000_000, current.limits.tokensPerMonth),
    },
  };
}
