import { verifyToken, verifyApiToken, canEdit, AuthError, type Session } from "./auth";
import { getProjects, providerFor, type Project } from "./projects";
import type { ContentProvider } from "./providers/types";
import { getStore } from "./store";
import { LimitError } from "./guards";
import { ProviderError } from "./providers/git-json";
import { EditError } from "./content";

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

export async function requireSession(req: Request, role?: "superadmin"): Promise<Session> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) throw new AuthError("Нужно войти.");
  let s: Session;
  try { s = token.startsWith("cb_") ? await verifyApiToken(token, getStore()) : await verifyToken(token, getStore()); } catch (e) { throw e instanceof AuthError ? e : new AuthError("Сессия истекла, войдите снова."); }
  if (role && s.role !== role) throw new AuthError("Недостаточно прав.");
  return s;
}

/** Resolves a project the user may edit, with its provider. */
export async function requireProject(s: Session, projectId: string | null | undefined): Promise<{ project: Project; provider: ContentProvider }> {
  const projects = await getProjects(getStore());
  const ids = Object.keys(projects).filter((id) => canEdit(s, id));
  const id = projectId || (ids.length === 1 ? ids[0] : "");
  const project = projects[id];
  if (!project || !canEdit(s, id)) throw new AuthError("Нет доступа к этому проекту.");
  return { project, provider: providerFor(project) };
}

/** Wraps a handler: known errors become friendly JSON, unknown ones are logged and hidden. */
export function handler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try { return await fn(req); } catch (e) {
      if (e instanceof AuthError) return json({ error: e.message }, 401);
      if (e instanceof LimitError) return json({ error: e.message }, 429);
      if (e instanceof EditError || e instanceof ProviderError) return json({ error: e.message }, 400);
      console.error(e);
      return json({ error: "Что-то пошло не так. Попробуйте ещё раз или напишите администратору." }, 500);
    }
  };
}
