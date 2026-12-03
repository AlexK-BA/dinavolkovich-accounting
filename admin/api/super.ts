import { handler, json, requireSession } from "../lib/http";
import { getStore } from "../lib/store";
import { getSettings, sanitizeSettings, ALLOWED_MODELS, type Settings } from "../lib/settings";
import { getUsers, saveUser, hashPassword, createApiToken, revokeApiTokens, type User } from "../lib/auth";
import { getUsage, globalTokens } from "../lib/guards";
import { getProjects, validateProject, FINBIZ, type Project } from "../lib/projects";
import { EditError } from "../lib/content";

/** Superadmin overview: settings, projects, users with usage, client requests. */
export const GET = handler(async (req) => {
  await requireSession(req, "superadmin");
  const store = getStore();
  const users = await getUsers(store);
  const list = await Promise.all(Object.values(users).map(async ({ passwordHash: _h, ...u }) => ({ ...u, usage: await getUsage(store, u.login) })));
  return json({ settings: await getSettings(store), models: ALLOWED_MODELS, users: list, projects: Object.values(await getProjects(store)),
    globalTokensThisMonth: await globalTokens(store), requests: await store.lrange("requests", 0, 49) });
});

/** action: settings | saveProject | deleteProject | addUser | setPassword | setDisabled | setProjects | apiToken | revokeTokens */
export const POST = handler(async (req) => {
  await requireSession(req, "superadmin");
  const store = getStore();
  const body = (await req.json()) as Record<string, any>;

  if (body.action === "settings") {
    const next = sanitizeSettings(body.settings as Partial<Settings>, await getSettings(store));
    await store.set("settings", next);
    return json({ ok: true, settings: next });
  }
  if (body.action === "saveProject" || body.action === "deleteProject") {
    const saved = (await store.get<Record<string, Project>>("projects")) ?? {};
    const p = body.project as Project;
    if (p?.id === FINBIZ.id) throw new EditError("Встроенный проект меняется в коде.");
    if (body.action === "deleteProject") { delete saved[String(body.id)]; await store.set("projects", saved); return json({ ok: true }); }
    const errs = validateProject(p);
    if (errs.length) throw new EditError(errs.join("\n"));
    saved[p.id] = p; await store.set("projects", saved);
    return json({ ok: true });
  }

  const users = await getUsers(store);
  if (body.action === "addUser") {
    const login = String(body.login ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(login)) throw new EditError("Логин: 3–32 символа, латиница, цифры, . _ -");
    if (users[login]) throw new EditError("Такой логин уже есть.");
    if (String(body.password ?? "").length < 10) throw new EditError("Пароль минимум 10 символов.");
    const user: User = { login, name: String(body.name ?? login).slice(0, 60), role: body.role === "superadmin" ? "superadmin" : "client",
      telegramId: Number(body.telegramId), passwordHash: await hashPassword(String(body.password)),
      projects: Array.isArray(body.projects) ? body.projects.map(String) : [] };
    if (!Number.isInteger(user.telegramId) || user.telegramId <= 0) throw new EditError("Нужен числовой Telegram ID.");
    await saveUser(store, user);
    return json({ ok: true });
  }
  const user = users[String(body.login)];
  if (!user) throw new EditError("Нет такого пользователя.");
  if (body.action === "setPassword") {
    if (String(body.password ?? "").length < 10) throw new EditError("Пароль минимум 10 символов.");
    await saveUser(store, { ...user, passwordHash: await hashPassword(String(body.password)) }); return json({ ok: true });
  }
  if (body.action === "setDisabled") { await saveUser(store, { ...user, disabled: !!body.disabled }); if (body.disabled) await revokeApiTokens(store, user.login); return json({ ok: true }); }
  if (body.action === "setProjects") { await saveUser(store, { ...user, projects: (body.projects ?? []).map(String) }); return json({ ok: true }); }
  if (body.action === "apiToken") return json({ ok: true, token: await createApiToken(store, user.login), note: "Показывается один раз. Используйте как Bearer-токен для /api/mcp." });
  if (body.action === "revokeTokens") { await revokeApiTokens(store, user.login); return json({ ok: true }); }
  return json({ error: "Неизвестное действие." }, 400);
});
