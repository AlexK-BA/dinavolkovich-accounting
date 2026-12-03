import { getStore } from "../lib/store";
import { getUsers } from "../lib/auth";
import { sendMessage } from "../lib/telegram";

/** Bot webhook. /start opens the admin Mini App for allowed accounts; others get their Telegram ID to pass to the admin. */
export async function POST(req: Request) {
  if (req.headers.get("x-telegram-bot-api-secret-token") !== process.env.TELEGRAM_WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
  const update = (await req.json()) as { message?: { chat: { id: number }; from?: { id: number }; text?: string } };
  const msg = update.message;
  if (!msg?.from) return new Response("ok");
  const allowed = Object.values(await getUsers(getStore())).some((u) => u.telegramId === msg.from!.id && !u.disabled);
  if (!allowed) {
    await sendMessage(msg.chat.id, `Нет доступа. Ваш Telegram ID: ${msg.from.id} — передайте его администратору.`);
  } else {
    await sendMessage(msg.chat.id, "Админка сайта finbizcentrum.pl. Нажмите кнопку, чтобы открыть.", {
      inline_keyboard: [[{ text: "Открыть админку", web_app: { url: process.env.ADMIN_URL } }]],
    });
  }
  return new Response("ok");
}
