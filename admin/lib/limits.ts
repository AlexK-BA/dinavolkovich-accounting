import type { Store } from "./store";
import type { Settings } from "./settings";

const day = (d: Date) => d.toISOString().slice(0, 10);
const month = (d: Date) => d.toISOString().slice(0, 7);

export interface Usage { requestsToday: number; tokensThisMonth: number }

export async function getUsage(store: Store, login: string, now = new Date()): Promise<Usage> {
  return {
    requestsToday: Number((await store.get(`usage:req:${login}:${day(now)}`)) ?? 0),
    tokensThisMonth: Number((await store.get(`usage:tok:${login}:${month(now)}`)) ?? 0),
  };
}

/** Throws a user-facing error if the user is over a limit; otherwise counts the request. Superadmin is not limited. */
export async function takeRequest(store: Store, login: string, role: string, settings: Settings, now = new Date()) {
  if (role === "superadmin") return;
  const u = await getUsage(store, login, now);
  if (u.requestsToday >= settings.limits.requestsPerDay) throw new LimitError("Лимит запросов на сегодня исчерпан. Попробуйте завтра.");
  if (u.tokensThisMonth >= settings.limits.tokensPerMonth) throw new LimitError("Месячный лимит исчерпан. Напишите Алексу, чтобы увеличить лимит.");
  await store.incrby(`usage:req:${login}:${day(now)}`, 1, 2 * 86400);
}

export async function addTokens(store: Store, login: string, tokens: number, now = new Date()) {
  if (tokens > 0) await store.incrby(`usage:tok:${login}:${month(now)}`, tokens, 40 * 86400);
}

export class LimitError extends Error {}
