import { handler, json, requireSession } from "../lib/http";
import { getStore } from "../lib/store";
import { getProjects } from "../lib/projects";
import { canEdit } from "../lib/auth";

/** Who am I and which projects can I edit. */
export const GET = handler(async (req) => {
  const u = await requireSession(req);
  const projects = Object.values(await getProjects(getStore())).filter((p) => canEdit(u, p.id)).map((p) => ({ id: p.id, name: p.name, kind: p.provider.kind }));
  return json({ name: u.name, role: u.role, projects });
});
