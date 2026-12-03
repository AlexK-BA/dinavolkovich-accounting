import type { Content, EditableList } from "../content";
import type { Actor, ContentProvider, PreviewRef, PreviewStatus } from "./types";
import { GitHubRepo } from "../github";
import { checkForbidden, checkLanguages } from "../rules";

export interface GitJsonConfig {
  kind: "git-json";
  repo: string;                 // owner/name
  branch?: string;              // default main
  contentDir: string;           // e.g. src/content
  files: string[];              // e.g. ["texts.json", ...]
  lists?: EditableList[];
  langs?: string[];             // languages every text object must have, e.g. ["pl","ru","en"]
  forbidden?: { pattern: string; why: string }[];
  previewHostPrefix?: string;   // Vercel project name, used to find the preview link
  tokenEnv?: string;            // env var with the GitHub token (default GITHUB_TOKEN)
}

const trailers = (a: Actor) => `Requested-by: ${a.name} (telegram ${a.tid})\nVia: content-bot`;
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");

export class GitJsonProvider implements ContentProvider {
  readonly kind = "git-json";
  readonly lists: EditableList[];
  private gh: GitHubRepo;
  constructor(private cfg: GitJsonConfig) {
    this.lists = cfg.lists ?? [];
    this.gh = new GitHubRepo(cfg.repo, process.env[cfg.tokenEnv ?? "GITHUB_TOKEN"] ?? "", cfg.branch ?? "main");
  }
  get guide() {
    return `Контент — JSON-файлы ${this.cfg.files.join(", ")}. Путь — массив ключей внутри файла.` +
      (this.cfg.langs?.length ? ` Тексты хранятся по языкам (${this.cfg.langs.join(", ")}): меняя один язык, обнови остальные.` : "") +
      (this.lists.length ? ` Списки, куда можно добавлять/удалять элементы: ${this.lists.map((l) => `${l.label} (${l.file} ${JSON.stringify(l.path)})`).join("; ")}.` : "");
  }
  async load() {
    const base = await this.gh.headSha();
    return { base, content: await this.gh.readJsonFiles(base, this.cfg.contentDir, this.cfg.files) };
  }
  validate(content: Content): string[] {
    return [...checkForbidden(content, this.cfg.forbidden ?? []), ...(this.cfg.langs?.length ? checkLanguages(content, this.cfg.langs) : [])];
  }
  async createPreview(content: Content, _o: Content, base: string, actor: Actor, summary: string[], requests: string[]): Promise<PreviewRef> {
    const branch = `content/${actor.login}-${stamp()}`;
    const title = `Правки контента от ${actor.name}`;
    await this.gh.commitJsonFiles(branch, base, this.cfg.contentDir, content,
      `content: ${title}\n\n${summary.map((s) => `- ${s}`).join("\n")}\n\n${trailers(actor)}`,
      { name: `${actor.name} (via content-bot)`, email: "content-bot@users.noreply.github.com" });
    const body = [`**Кто:** ${actor.name} (Telegram ${actor.tid}), через content-bot`, `**Когда:** ${new Date().toISOString()}`, "",
      "**Запросы:**", ...requests.map((r) => `> ${r.replace(/\n/g, " ")}`), "", "**Изменения:**", ...summary.map((s) => `- ${s}`)].join("\n");
    const pr = await this.gh.openPr(branch, title, body);
    return { ref: `${pr.number}:${branch}`, url: pr.url };
  }
  private parse(ref: PreviewRef) { const [n, ...b] = ref.ref.split(":"); return { number: Number(n), branch: b.join(":") }; }
  async previewStatus(ref: PreviewRef): Promise<PreviewStatus> {
    const { number } = this.parse(ref);
    const head = (await this.gh.getPr(number)).headSha;
    return { previewUrl: await this.gh.previewUrl(head, this.cfg.previewHostPrefix), checks: await this.gh.checksState(head) };
  }
  async publish(ref: PreviewRef, actor: Actor, summary: string[]) {
    const { number } = this.parse(ref);
    const pr = await this.gh.getPr(number);
    if (pr.merged || pr.state !== "open") throw new ProviderError("Это превью уже закрыто. Отмените правки и начните заново.");
    const checks = await this.gh.checksState(pr.headSha);
    if (checks === "pending") throw new ProviderError("Сайт ещё проверяется. Подождите минуту и нажмите снова.");
    if (checks === "failed") throw new ProviderError("Проверка сайта не прошла. Отмените правки или напишите администратору.");
    const sha = await this.gh.mergePr(number, pr.headSha, `content: правки от ${actor.name} (#${number})`, `${summary.map((s) => `- ${s}`).join("\n")}\n\n${trailers(actor)}`);
    return { id: sha, url: ref.url };
  }
  async cancel(ref: PreviewRef) { const { number, branch } = this.parse(ref); await this.gh.closePr(number, branch); }
}

export class ProviderError extends Error {}
