import type { Store } from "./store";
import type { Settings } from "./settings";
import { sendMessage } from "./telegram";

/**
 * Protection against burning LLM tokens and build minutes:
 * - per-user burst limit, daily request limit, monthly token budget;
 * - one request at a time per user (no parallel loops);
 * - global monthly LLM budget for everyone (kill switch, superadmin notified once);
 * - per-project previews/publishes per day and a cooldown between publishes (each one may trigger a site build);
 * - status polling limit (UI refresh never calls the LLM, but still hits GitHub).
 * Nothing runs on a timer server-side: every LLM call and every build starts from a human action.
 */
const day = (d: Date) => d.toISOString().slice(0, 10);
const month = (d: Date) => d.toISOString().slice(0, 7);
const minute = (d: Date) => d.toISOString().slice(0, 16);

export class LimitError extends Error {}

export interface Usage { requestsToday: number; tokensThisMonth: number }
export async function getUsage(store: Store, login: string, now = new Date()): Promise<Usage> {
  return {
    requestsToday: Number((await store.get(`usage:req:${login}:${day(now)}`)) ?? 0),
    tokensThisMonth: Number((await store.get(`usage:tok:${login}:${month(now)}`)) ?? 0),
  };
}
export const globalTokens = async (store: Store, now = new Date()) => Number((await store.get(`usage:tok:*:${month(now)}`)) ?? 0);

/** Before an LLM call. Superadmin skips per-user limits but not the global budget. */
export async function beforeChat(store: Store, login: string, role: string, s: Settings, now = new Date()) {
  if ((await globalTokens(store, now)) >= s.limits.globalTokensPerMonth) throw new LimitError("Общий месячный лимит ИИ исчерпан. Администратор уже знает.");
  if (role !== "superadmin") {
    const u = await getUsage(store, login, now);
    if (u.requestsToday >= s.limits.requestsPerDay) throw new LimitError("Лимит запросов на сегодня исчерпан. Попробуйте завтра.");
    if (u.tokensThisMonth >= s.limits.tokensPerMonth) throw new LimitError("Месячный лимит исчерпан. Напишите администратору, чтобы увеличить его.");
    const burst = await store.incrby(`usage:min:${login}:${minute(now)}`, 1, 120);
    if (burst > s.limits.requestsPerMinute) throw new LimitError("Слишком часто. Подождите минуту.");
  }
  if (await store.get(`lock:chat:${login}`)) throw new LimitError("Предыдущий запрос ещё обрабатывается.");
  await store.set(`lock:chat:${login}`, 1, 90);
  await store.incrby(`usage:req:${login}:${day(now)}`, 1, 2 * 86400);
}

export async function afterChat(store: Store, login: string, tokens: number, s: Settings, now = new Date()) {
  await store.del(`lock:chat:${login}`);
  if (tokens <= 0) return;
  await store.incrby(`usage:tok:${login}:${month(now)}`, tokens, 40 * 86400);
  const total = await store.incrby(`usage:tok:*:${month(now)}`, tokens, 40 * 86400);
  if (total >= s.limits.globalTokensPerMonth && !(await store.get(`notified:budget:${month(now)}`))) {
    await store.set(`notified:budget:${month(now)}`, 1, 40 * 86400);
    const admin = process.env.SUPERADMIN_TELEGRAM_ID;
    if (admin) await sendMessage(admin, `Content-bot: общий месячный лимит токенов (${s.limits.globalTokensPerMonth}) исчерпан, чат отключён до следующего месяца или увеличения лимита.`);
  }
}

/** Builds/deploys are the expensive part on Vercel/Cloudflare: cap them per project. */
export async function beforePreview(store: Store, project: string, role: string, s: Settings, now = new Date()) {
  if (role === "superadmin") return;
  const n = await store.incrby(`usage:preview:${project}:${day(now)}`, 1, 2 * 86400);
  if (n > s.limits.previewsPerDay) throw new LimitError("Лимит превью на сегодня исчерпан. Попробуйте завтра.");
}
export async function beforePublish(store: Store, project: string, role: string, s: Settings, now = new Date()) {
  const last = Number((await store.get(`publish:last:${project}`)) ?? 0);
  if (role !== "superadmin") {
    if (now.getTime() - last < s.limits.publishCooldownSec * 1000) throw new LimitError("Сайт только что обновлялся. Подождите пару минут.");
    const n = Number((await store.get(`usage:publish:${project}:${day(now)}`)) ?? 0);
    if (n >= s.limits.publishesPerDay) throw new LimitError("Лимит публикаций на сегодня исчерпан.");
  }
}
export async function afterPublish(store: Store, project: string, now = new Date()) {
  await store.set(`publish:last:${project}`, now.getTime(), 86400);
  await store.incrby(`usage:publish:${project}:${day(now)}`, 1, 2 * 86400);
}

/** Status refresh from the UI: cheap, but capped to avoid hammering GitHub. */
export async function beforeStatus(store: Store, login: string, now = new Date()) {
  const n = await store.incrby(`usage:status:${login}:${minute(now)}`, 1, 120);
  if (n > 20) throw new LimitError("Слишком частое обновление.");
}
