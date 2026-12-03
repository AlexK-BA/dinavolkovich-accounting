import type { Store } from "./store";

/** Runtime settings, changed by the superadmin in the app (no redeploy needed). */
export interface Settings {
  enabled: boolean;
  model: string;                 // Claude model id
  maxTokens: number;             // cap per model response
  maxToolRounds: number;         // cap of tool calls per chat request
  limits: {
    requestsPerDay: number;      // per client
    requestsPerMinute: number;   // per client, burst protection
    tokensPerMonth: number;      // per client
    globalTokensPerMonth: number;// all users together: hard kill switch for the LLM budget
    previewsPerDay: number;      // per project: every preview may start a site build
    publishesPerDay: number;     // per project: every publish deploys the site
    publishCooldownSec: number;  // per project: minimum pause between publishes
  };
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  model: "claude-sonnet-5-5",
  maxTokens: 1024,
  maxToolRounds: 6,
  limits: {
    requestsPerDay: 40, requestsPerMinute: 6, tokensPerMonth: 400_000, globalTokensPerMonth: 3_000_000,
    previewsPerDay: 15, publishesPerDay: 10, publishCooldownSec: 120,
  },
};

export const ALLOWED_MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"];

export async function getSettings(store: Store): Promise<Settings> {
  const s = await store.get<Partial<Settings>>("settings");
  return { ...DEFAULT_SETTINGS, ...s, limits: { ...DEFAULT_SETTINGS.limits, ...s?.limits } };
}

const BOUNDS: Record<keyof Settings["limits"], [number, number]> = {
  requestsPerDay: [0, 1000], requestsPerMinute: [1, 30], tokensPerMonth: [0, 20_000_000], globalTokensPerMonth: [0, 100_000_000],
  previewsPerDay: [0, 200], publishesPerDay: [0, 100], publishCooldownSec: [0, 3600],
};

export function sanitizeSettings(input: Partial<Settings>, current: Settings): Settings {
  const n = (v: unknown, min: number, max: number, d: number) => {
    const x = Number(v); return v !== undefined && v !== null && v !== "" && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : d;
  };
  const limits = { ...current.limits };
  for (const k of Object.keys(BOUNDS) as (keyof Settings["limits"])[]) limits[k] = n(input.limits?.[k], ...BOUNDS[k], current.limits[k]);
  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : current.enabled,
    model: input.model && ALLOWED_MODELS.includes(input.model) ? input.model : current.model,
    maxTokens: n(input.maxTokens, 256, 4096, current.maxTokens),
    maxToolRounds: n(input.maxToolRounds, 1, 12, current.maxToolRounds),
    limits,
  };
}
