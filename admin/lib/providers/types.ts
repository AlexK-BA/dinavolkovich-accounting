import type { Content, EditableList } from "../content";

/** Who asked for a change: goes into commit messages, PR bodies and WordPress revision notes. */
export interface Actor { name: string; login: string; tid: number }

export interface PreviewRef { ref: string; url?: string }          // ref: PR number / branch, or WP post ids
export interface PreviewStatus { previewUrl: string | null; checks: "pending" | "passed" | "failed" | "none" }

/**
 * A content backend. Everything project-specific lives here; chat, limits, history and UI are shared.
 * - git-json: content files in a Git repo; preview = branch + PR (+ Vercel/Netlify preview); publish = merge.
 * - wordpress: allowed text blocks of allowed pages via REST; preview = autosave preview link; publish = update page.
 */
export interface ContentProvider {
  readonly kind: string;
  /** Short description for the model: what can be edited and how paths look. */
  readonly guide: string;
  readonly lists: EditableList[];
  /** Latest published content. `base` identifies the version (commit sha / modified dates). */
  load(): Promise<{ base: string; content: Content }>;
  /** Project rules (languages, forbidden phrases, HTML skeleton...). Empty = OK. */
  validate(content: Content, original: Content): string[];
  createPreview(content: Content, original: Content, base: string, actor: Actor, summary: string[], requests: string[]): Promise<PreviewRef>;
  previewStatus(ref: PreviewRef): Promise<PreviewStatus>;
  /** Publishes; returns an id for history (commit sha / revision ids). */
  publish(ref: PreviewRef, actor: Actor, summary: string[]): Promise<{ id: string; url?: string }>;
  cancel(ref: PreviewRef): Promise<void>;
}
