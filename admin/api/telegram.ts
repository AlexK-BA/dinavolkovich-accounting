import { getStore } from "../lib/store";
import { getUsers } from "../lib/auth";
import { sendMessage } from "../lib/telegram";

/** Bot webhook. /start opens the admin Mini App for allowed accounts; others get their Telegram ID to pass to the admin. */
export async function POST(req: Request) {
  if (req.headers.get("x-telegram-bot-api-secret-token") !== process.env.TELEGRAM_WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
  const update = (await req.json()) as { message?: { chat: { id: number }; from?: { id: number }; text?: string } };
  const msg = update.message;
  if (!msg?.from || !msg.text?.startsWith("/start")) return new Response("ok"); // the bot only answers /start
  const store = getStore();
  const n = await store.incrby(`tg:start:${msg.from.id}:${new Date().toISOString().slice(0, 13)}`, 1, 7200);
  if (n > 5) return new Response("ok"); // spam protection: max 5 replies per hour per account
  const allowed = Object.values(await getUsers(store)).some((u) => u.telegramId === msg.from!.id && !u.disabled);
  if (!allowed) {
    await sendMessage(msg.chat.id, `Нет доступа. Ваш Telegram ID: ${msg.from.id} — передайте его администратору.`);
  } else {
    await sendMessage(msg.chat.id, "Админка сайта. Нажмите кнопку, чтобы открыть.", {
      inline_keyboard: [[{ text: "Открыть админку", web_app: { url: process.env.ADMIN_URL } }]],
    });
  }
  return new Response("ok");
}
