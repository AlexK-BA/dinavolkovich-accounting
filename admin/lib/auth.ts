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
}
export interface Session { login: string; name: string; role: Role; tid: number }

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
  return { login, name: user.name, role: user.role, tid: user.telegramId };
}

export class AuthError extends Error {}
