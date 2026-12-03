import { handler, json } from "../lib/http";
import { getStore } from "../lib/store";
import { checkLogin, issueToken, AuthError } from "../lib/auth";
import { verifyInitData } from "../lib/telegram";

/** Login = Telegram Mini App signature + allowed Telegram account + login/password. */
export const POST = handler(async (req) => {
  const { initData, login, password } = (await req.json()) as { initData?: string; login?: string; password?: string };
  const tg = verifyInitData(initData ?? "", process.env.TELEGRAM_BOT_TOKEN ?? "");
  if (!tg) throw new AuthError("Откройте админку из Telegram-бота.");
  if (!login || !password) throw new AuthError("Введите логин и пароль.");
  const user = await checkLogin(getStore(), login.trim(), password, tg.id);
  return json({ token: await issueToken(user), name: user.name, role: user.role });
});
