import { verifyToken, AuthError, type Session } from "./auth";
import { getStore } from "./store";
import { LimitError } from "./limits";
import { EditError } from "./content";

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

export async function requireSession(req: Request, role?: "superadmin"): Promise<Session> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) throw new AuthError("Нужно войти.");
  let s: Session;
  try { s = await verifyToken(token, getStore()); } catch (e) { throw e instanceof AuthError ? e : new AuthError("Сессия истекла, войдите снова."); }
  if (role && s.role !== role) throw new AuthError("Недостаточно прав.");
  return s;
}

/** Wraps a handler: known errors become friendly JSON, unknown ones are logged and hidden. */
export function handler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try { return await fn(req); } catch (e) {
      if (e instanceof AuthError) return json({ error: e.message }, 401);
      if (e instanceof LimitError) return json({ error: e.message }, 429);
      if (e instanceof EditError) return json({ error: e.message }, 400);
      console.error(e);
      return json({ error: "Что-то пошло не так. Попробуйте ещё раз или напишите Алексу." }, 500);
    }
  };
}
