import type { Store } from "./store";
import type { ContentProvider } from "./providers/types";
import { GitJsonProvider, type GitJsonConfig } from "./providers/git-json";
import { WordPressProvider, type WordPressConfig } from "./providers/wordpress";

/** A connected site. Projects are configured by the superadmin (stored as JSON); secrets stay in env vars. */
export interface Project { id: string; name: string; provider: GitJsonConfig | WordPressConfig; notifyTelegramId?: number }

/** Built-in preset for finbizcentrum.pl. Forbidden patterns mirror scripts/content-rules.mjs (checked by a test). */
export const FINBIZ: Project = {
  id: "finbiz",
  name: "finbizcentrum.pl",
  provider: {
    kind: "git-json",
    repo: "AlexK-BA/dinavolkovich-accounting",
    contentDir: "src/content",
    files: ["texts.json", "services.json", "faq.json", "contacts.json"],
    lists: [{ file: "faq.json", path: [], label: "FAQ", maxItems: 20 }],
    langs: ["pl", "ru", "en"],
    previewHostPrefix: "dinavolkovich-accounting",
    forbidden: [
      { pattern: "konsultac|консультац|consultation|consulting", why: "consultations (not offered)" },
      { pattern: "doradztw\\p{L}* podatkow|doradc\\p{L}* podatkow|tax advi[cs]|налогов\\p{L}* консульт", why: "tax advice (doradztwo podatkowe is reserved)" },
      { pattern: "wsparcie prawne|pomoc prawn|legal support|юридическ\\p{L}* (поддержк|помощ)", why: "legal services (not offered)" },
      { pattern: "legalizac|легализац|legalization|legalisation", why: "legalization help (not offered)" },
      { pattern: "rejestracj\\p{L}* (firm|działalno|spółk|jdg)|регистрац\\p{L}* (бизнес|фирм|компан|jdg)|business registration|company registration(?! documents)|zakładani\\p{L}* (firm|spółk)", why: "company registration (not offered)" },
    ],
  },
};

export async function getProjects(store: Store): Promise<Record<string, Project>> {
  const saved = (await store.get<Record<string, Project>>("projects")) ?? {};
  return { [FINBIZ.id]: FINBIZ, ...saved };
}

export function validateProject(p: Project): string[] {
  const errs: string[] = [];
  if (!/^[a-z0-9-]{2,32}$/.test(p.id ?? "")) errs.push("id: 2–32 символа a-z0-9-");
  if (!p.name) errs.push("name обязателен");
  const pr = p.provider as any;
  if (pr?.kind === "git-json") {
    if (!/^[\w.-]+\/[\w.-]+$/.test(pr.repo ?? "")) errs.push("repo: owner/name");
    if (!pr.contentDir || !Array.isArray(pr.files) || !pr.files.length) errs.push("contentDir и files обязательны");
    if ((pr.files as string[]).some((f) => !/^[\w.-]+\.json$/.test(f))) errs.push("files: только .json без папок");
  } else if (pr?.kind === "wordpress") {
    if (!/^https:\/\//.test(pr.url ?? "")) errs.push("url: https://...");
    if (!pr.user || !pr.appPasswordEnv) errs.push("user и appPasswordEnv обязательны");
    if (!Array.isArray(pr.pages) || !pr.pages.length) errs.push("pages: список страниц, которые можно править");
  } else errs.push("provider.kind: git-json или wordpress");
  for (const f of pr?.forbidden ?? []) { try { new RegExp(f.pattern, "iu"); } catch { errs.push(`неверное выражение: ${f.pattern}`); } }
  return errs;
}

export function providerFor(p: Project): ContentProvider {
  return p.provider.kind === "wordpress" ? new WordPressProvider(p.provider) : new GitJsonProvider(p.provider);
}
