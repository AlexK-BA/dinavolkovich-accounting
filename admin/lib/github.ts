import { CONTENT_DIR, CONTENT_FILES, type Content } from "./content";

/** Minimal GitHub REST client for the site repository (GITHUB_REPO = owner/name, GITHUB_TOKEN with contents + pull requests write). */
const repo = () => process.env.GITHUB_REPO ?? "AlexK-BA/dinavolkovich-accounting";
const BASE = "main";

async function gh<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`https://api.github.com/repos/${repo()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub ${init.method ?? "GET"} ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (res.status === 204 ? null : await res.json()) as T;
}

export async function mainSha(): Promise<string> {
  return (await gh(`/git/ref/heads/${BASE}`)).object.sha;
}

/** Reads all content files at a commit. */
export async function readContent(ref: string): Promise<Content> {
  const out = {} as Content;
  for (const f of CONTENT_FILES) {
    const file = await gh(`/contents/${CONTENT_DIR}/${f}?ref=${ref}`);
    out[f] = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
  }
  return out;
}

export interface Author { name: string; email: string }

/** Creates a branch with ONE commit containing all changed content files. */
export async function commitContent(branch: string, baseSha: string, content: Content, message: string, author: Author): Promise<string> {
  const baseCommit = await gh(`/git/commits/${baseSha}`);
  const tree = await gh(`/git/trees`, {
    method: "POST",
    body: JSON.stringify({
      base_tree: baseCommit.tree.sha,
      tree: CONTENT_FILES.map((f) => ({ path: `${CONTENT_DIR}/${f}`, mode: "100644", type: "blob", content: JSON.stringify(content[f], null, 2) + "\n" })),
    }),
  });
  const commit = await gh(`/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message, tree: tree.sha, parents: [baseSha], author: { ...author, date: new Date().toISOString() } }),
  });
  await gh(`/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }) });
  return commit.sha;
}

export async function openPr(branch: string, title: string, body: string): Promise<{ number: number; url: string }> {
  const pr = await gh(`/pulls`, { method: "POST", body: JSON.stringify({ title, head: branch, base: BASE, body }) });
  return { number: pr.number, url: pr.html_url };
}

export async function closePr(number: number, branch: string) {
  await gh(`/pulls/${number}`, { method: "PATCH", body: JSON.stringify({ state: "closed" }) }).catch(() => undefined);
  await gh(`/git/refs/heads/${branch}`, { method: "DELETE" }).catch(() => undefined);
}

export async function getPr(number: number) {
  const pr = await gh(`/pulls/${number}`);
  return { state: pr.state as string, merged: !!pr.merged, headSha: pr.head.sha as string, mergeable: pr.mergeable as boolean | null };
}

/** "passed" when every check except the AI review bot finished successfully. */
export async function checksState(sha: string): Promise<"pending" | "passed" | "failed"> {
  const runs = (await gh(`/commits/${sha}/check-runs?per_page=50`)).check_runs as { name: string; status: string; conclusion: string | null }[];
  const relevant = runs.filter((r) => r.name !== "claude-review");
  if (!relevant.length || relevant.some((r) => r.status !== "completed")) return "pending";
  return relevant.every((r) => ["success", "neutral", "skipped"].includes(r.conclusion ?? "")) ? "passed" : "failed";
}

/** Preview link of the site build for this branch: Vercel's PR check carries the preview host. */
export async function previewUrl(branch: string, headSha?: string): Promise<string | null> {
  const site = (process.env.SITE_VERCEL_PROJECT ?? "dinavolkovich-accounting").toLowerCase();
  const runs = (await gh(`/commits/${headSha ?? encodeURIComponent(branch)}/check-runs?per_page=50`)).check_runs as { name: string; output?: { summary?: string } }[];
  for (const r of runs) {
    const host = r.output?.summary?.match(/open-feedback\/([a-z0-9.-]+\.vercel\.app)/i)?.[1];
    if (host && host.toLowerCase().startsWith(site)) return `https://${host}`;
  }
  return null;
}

export async function mergePr(number: number, sha: string, title: string, message: string): Promise<string> {
  const r = await gh(`/pulls/${number}/merge`, { method: "PUT", body: JSON.stringify({ merge_method: "squash", sha, commit_title: title, commit_message: message }) });
  return r.sha as string;
}
