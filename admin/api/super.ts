import { handler, json, requireSession } from "../lib/http";
import { getStore } from "../lib/store";
import { getSettings, sanitizeSettings, ALLOWED_MODELS, type Settings } from "../lib/settings";
import { getUsers, saveUser, hashPassword, type User } from "../lib/auth";
import { getUsage } from "../lib/limits";
import { EditError } from "../lib/content";

/** Superadmin overview: settings, users with usage, feature requests from clients. */
export const GET = handler(async (req) => {
  await requireSession(req, "superadmin");
  const store = getStore();
  const users = await getUsers(store);
  const list = await Promise.all(Object.values(users).map(async ({ passwordHash: _h, ...u }) => ({ ...u, usage: await getUsage(store, u.login) })));
  return json({ settings: await getSettings(store), models: ALLOWED_MODELS, users: list, requests: await store.lrange("requests", 0, 49) });
});

/** action: settings | addUser | setPassword | setDisabled */
export const POST = handler(async (req) => {
  await requireSession(req, "superadmin");
  const store = getStore();
  const body = (await req.json()) as Record<string, any>;
  if (body.action === "settings") {
    const next = sanitizeSettings(body.settings as Partial<Settings>, await getSettings(store));
    await store.set("settings", next);
    return json({ ok: true, settings: next });
  }
  const users = await getUsers(store);
  if (body.action === "addUser") {
    const login = String(body.login ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(login)) throw new EditError("Логин: 3–32 символа, латиница, цифры, . _ -");
    if (users[login]) throw new EditError("Такой логин уже есть.");
    if (String(body.password ?? "").length < 10) throw new EditError("Пароль минимум 10 символов.");
    const user: User = { login, name: String(body.name ?? login).slice(0, 60), role: body.role === "superadmin" ? "superadmin" : "client",
      telegramId: Number(body.telegramId), passwordHash: await hashPassword(String(body.password)) };
    if (!Number.isInteger(user.telegramId) || user.telegramId <= 0) throw new EditError("Нужен числовой Telegram ID.");
    await saveUser(store, user);
    return json({ ok: true });
  }
  const user = users[String(body.login)];
  if (!user) throw new EditError("Нет такого пользователя.");
  if (body.action === "setPassword") {
    if (String(body.password ?? "").length < 10) throw new EditError("Пароль минимум 10 символов.");
    await saveUser(store, { ...user, passwordHash: await hashPassword(String(body.password)) });
    return json({ ok: true });
  }
  if (body.action === "setDisabled") { await saveUser(store, { ...user, disabled: !!body.disabled }); return json({ ok: true }); }
  return json({ error: "Неизвестное действие." }, 400);
});
