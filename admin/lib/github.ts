/** Minimal GitHub REST client for one repository. */
export class GitHubRepo {
  constructor(private repo: string, private token: string, private base = "main", private fetchImpl: typeof fetch = (...a) => fetch(...a)) {}

  private async gh<T = any>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetchImpl(`https://api.github.com/repos/${this.repo}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) throw new Error(`GitHub ${init.method ?? "GET"} ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    return (res.status === 204 ? null : await res.json()) as T;
  }

  async headSha(): Promise<string> { return (await this.gh(`/git/ref/heads/${this.base}`)).object.sha; }

  async readJsonFiles(ref: string, dir: string, files: string[]): Promise<Record<string, unknown>> {
    const out: Record<string, unknown> = {};
    for (const f of files) {
      const file = await this.gh(`/contents/${dir}/${f}?ref=${ref}`);
      out[f] = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
    }
    return out;
  }

  /** One commit on a new branch with all content files. */
  async commitJsonFiles(branch: string, baseSha: string, dir: string, content: Record<string, unknown>, message: string, author: { name: string; email: string }) {
    const baseCommit = await this.gh(`/git/commits/${baseSha}`);
    const tree = await this.gh(`/git/trees`, { method: "POST", body: JSON.stringify({
      base_tree: baseCommit.tree.sha,
      tree: Object.entries(content).map(([f, data]) => ({ path: `${dir}/${f}`, mode: "100644", type: "blob", content: JSON.stringify(data, null, 2) + "\n" })),
    }) });
    const commit = await this.gh(`/git/commits`, { method: "POST", body: JSON.stringify({ message, tree: tree.sha, parents: [baseSha], author: { ...author, date: new Date().toISOString() } }) });
    await this.gh(`/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }) });
    return commit.sha as string;
  }

  async openPr(branch: string, title: string, body: string) {
    const pr = await this.gh(`/pulls`, { method: "POST", body: JSON.stringify({ title, head: branch, base: this.base, body }) });
    return { number: pr.number as number, url: pr.html_url as string };
  }
  async closePr(number: number, branch: string) {
    await this.gh(`/pulls/${number}`, { method: "PATCH", body: JSON.stringify({ state: "closed" }) }).catch(() => undefined);
    await this.gh(`/git/refs/heads/${branch}`, { method: "DELETE" }).catch(() => undefined);
  }
  async getPr(number: number) {
    const pr = await this.gh(`/pulls/${number}`);
    return { state: pr.state as string, merged: !!pr.merged, headSha: pr.head.sha as string };
  }
  /** "passed" when every check except AI review / comment bots finished successfully. */
  async checksState(sha: string): Promise<"pending" | "passed" | "failed" | "none"> {
    const runs = (await this.gh(`/commits/${sha}/check-runs?per_page=50`)).check_runs as { name: string; status: string; conclusion: string | null }[];
    const relevant = runs.filter((r) => !/claude-review|vercel preview comments/i.test(r.name));
    if (!relevant.length) return "none";
    if (relevant.some((r) => r.status !== "completed")) return "pending";
    return relevant.every((r) => ["success", "neutral", "skipped"].includes(r.conclusion ?? "")) ? "passed" : "failed";
  }
  /** Preview link from Vercel's PR check (its summary carries the preview host). */
  async previewUrl(sha: string, hostPrefix?: string): Promise<string | null> {
    const runs = (await this.gh(`/commits/${sha}/check-runs?per_page=50`)).check_runs as { output?: { summary?: string } }[];
    for (const r of runs) {
      const host = r.output?.summary?.match(/open-feedback\/([a-z0-9.-]+\.vercel\.app)/i)?.[1];
      if (host && (!hostPrefix || host.toLowerCase().startsWith(hostPrefix.toLowerCase()))) return `https://${host}`;
    }
    return null;
  }
  async mergePr(number: number, sha: string, title: string, message: string): Promise<string> {
    const r = await this.gh(`/pulls/${number}/merge`, { method: "PUT", body: JSON.stringify({ merge_method: "squash", sha, commit_title: title, commit_message: message }) });
    return r.sha as string;
  }
}
