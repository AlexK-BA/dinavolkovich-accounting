import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import type { Store } from "./store";

export type Role = "superadmin" | "client";
export interface User {
  login: string;
  name: string;
  role: Role;
  telegramId: number;
  passwordHash: string;
  disabled?: boolean;
  /** Project ids this user may edit; superadmin may edit all. */
  projects?: string[];
}
export interface Session { login: string; name: string; role: Role; tid: number; projects: string[] | "*" }

export const sessionOf = (u: User): Session => ({ login: u.login, name: u.name, role: u.role, tid: u.telegramId, projects: u.role === "superadmin" ? "*" : u.projects ?? [] });

/** Users live in the store; the superadmin can also be bootstrapped from env vars. */
export async function getUsers(store: Store): Promise<Record<string, User>> {
  const users = (await store.get<Record<string, User>>("users")) ?? {};
  const { SUPERADMIN_LOGIN, SUPERADMIN_PASSWORD_HASH, SUPERADMIN_TELEGRAM_ID } = process.env;
  if (SUPERADMIN_LOGIN && SUPERADMIN_PASSWORD_HASH && SUPERADMIN_TELEGRAM_ID && !users[SUPERADMIN_LOGIN]) {
    users[SUPERADMIN_LOGIN] = {
      login: SUPERADMIN_LOGIN, name: "Superadmin", role: "superadmin",
      telegramId: Number(SUPERADMIN_TELEGRAM_ID), passwordHash: SUPERADMIN_PASSWORD_HASH,
    };
  }
  return users;
}

export async function saveUser(store: Store, user: User) {
  const users = (await store.get<Record<string, User>>("users")) ?? {};
  users[user.login] = user;
  await store.set("users", users);
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);

const MAX_FAILS = 5;
const LOCK_SECONDS = 15 * 60;

/** Checks login + password + that the request comes from the user's own Telegram account. */
export async function checkLogin(store: Store, login: string, password: string, telegramId: number): Promise<User> {
  const lockKey = `lock:${telegramId}`;
  const fails = Number((await store.get(lockKey)) ?? 0);
  if (fails >= MAX_FAILS) throw new AuthError("Слишком много попыток. Попробуйте через 15 минут.");
  const user = (await getUsers(store))[login];
  const ok = !!user && !user.disabled && user.telegramId === telegramId && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    await store.incrby(lockKey, 1, LOCK_SECONDS);
    throw new AuthError("Неверный логин или пароль.");
  }
  await store.del(lockKey);
  return user;
}

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(s);
};

export async function issueToken(u: User): Promise<string> {
  return new SignJWT({ name: u.name, role: u.role, tid: u.telegramId })
    .setProtectedHeader({ alg: "HS256" }).setSubject(u.login).setIssuedAt().setExpirationTime("12h").sign(secret());
}

export async function verifyToken(token: string, store: Store): Promise<Session> {
  const { payload } = await jwtVerify(token, secret());
  const login = String(payload.sub);
  const user = (await getUsers(store))[login];
  if (!user || user.disabled) throw new AuthError("Доступ отключён.");
  return sessionOf(user);
}

/** API tokens for the MCP endpoint (other agents/clients). Only a SHA-256 hash is stored. */
const sha = async (t: string) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))).toString("hex");
export async function createApiToken(store: Store, login: string): Promise<string> {
  const token = "cb_" + Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
  const tokens = (await store.get<Record<string, { login: string; at: string }>>("apitokens")) ?? {};
  tokens[await sha(token)] = { login, at: new Date().toISOString() };
  await store.set("apitokens", tokens);
  return token;
}
export async function revokeApiTokens(store: Store, login: string) {
  const tokens = (await store.get<Record<string, { login: string }>>("apitokens")) ?? {};
  for (const [h, t] of Object.entries(tokens)) if (t.login === login) delete tokens[h];
  await store.set("apitokens", tokens);
}
export async function verifyApiToken(token: string, store: Store): Promise<Session> {
  const t = ((await store.get<Record<string, { login: string }>>("apitokens")) ?? {})[await sha(token)];
  const user = t && (await getUsers(store))[t.login];
  if (!user || user.disabled) throw new AuthError("Неверный токен.");
  return sessionOf(user);
}

export function canEdit(s: Session, projectId: string) { return s.projects === "*" || s.projects.includes(projectId); }

export class AuthError extends Error {}
