// Plain JS module, kept identical to ../../scripts/content-rules.mjs (checked by a test)
import { checkContent } from "./content-rules.mjs";

/** Files the chat may change. Everything else in the repo (code, styles, images, legal texts) is off limits. */
export const CONTENT_DIR = "src/content";
export const CONTENT_FILES = ["texts.json", "services.json", "faq.json", "contacts.json"] as const;
export type ContentFile = (typeof CONTENT_FILES)[number];
export type Content = Record<ContentFile, unknown>;

/** One edit. Stored as an operation so it can be replayed on the latest site and undone later. */
export type Op =
  | { kind: "set"; file: ContentFile; path: (string | number)[]; value: string; old?: string }
  | { kind: "faq_add"; item: FaqItem }
  | { kind: "faq_remove"; index: number; old?: FaqItem };
export interface FaqItem { q: Record<"pl" | "ru" | "en", string>; a: Record<"pl" | "ru" | "en", string> }

export const validate = (c: Content): string[] => checkContent(c) as string[];

function isContentFile(f: string): f is ContentFile { return (CONTENT_FILES as readonly string[]).includes(f); }

/** Applies one operation in place; only existing text values can be changed (no new keys, no code). */
export function applyOp(c: Content, op: Op): Op {
  if (op.kind === "set") {
    if (!isContentFile(op.file)) throw new EditError(`Файл ${op.file} менять нельзя.`);
    if (!op.path.length) throw new EditError("Пустой путь.");
    let node: unknown = c[op.file];
    for (const seg of op.path.slice(0, -1)) {
      if (node == null || typeof node !== "object" || !(seg in (node as object))) throw new EditError(`Нет такого места: ${op.path.join(".")}`);
      node = (node as Record<string | number, unknown>)[seg];
    }
    const last = op.path[op.path.length - 1];
    const holder = node as Record<string | number, unknown>;
    if (holder == null || typeof holder !== "object" || typeof holder[last] !== "string") throw new EditError(`Менять можно только существующий текст: ${op.path.join(".")}`);
    if (typeof op.value !== "string" || !op.value.trim() || op.value.length > 2000) throw new EditError("Текст пустой или слишком длинный.");
    const old = holder[last] as string;
    holder[last] = op.value;
    return { ...op, old };
  }
  const faq = c["faq.json"] as FaqItem[];
  if (op.kind === "faq_add") {
    for (const part of ["q", "a"] as const) for (const l of ["pl", "ru", "en"] as const)
      if (typeof op.item?.[part]?.[l] !== "string" || !op.item[part][l].trim()) throw new EditError("Вопрос и ответ нужны на трёх языках.");
    if (faq.length >= 20) throw new EditError("Слишком много вопросов в FAQ.");
    faq.push(op.item);
    return op;
  }
  if (op.kind === "faq_remove") {
    if (!Number.isInteger(op.index) || op.index < 0 || op.index >= faq.length) throw new EditError("Нет такого вопроса.");
    const [old] = faq.splice(op.index, 1);
    return { ...op, old };
  }
  throw new EditError("Неизвестное действие.");
}

/** Replays ops on fresh content (e.g. the latest main branch). Returns applied ops with their old values. */
export function applyAll(c: Content, ops: Op[]): Op[] { return ops.map((op) => applyOp(c, op)); }

/** Operations that undo applied ops (used for rollback). */
export function inverse(applied: Op[]): Op[] {
  return [...applied].reverse().map((op): Op => {
    if (op.kind === "set") return { kind: "set", file: op.file, path: op.path, value: op.old ?? "" };
    if (op.kind === "faq_add") return { kind: "faq_remove", index: -1, old: op.item }; // index resolved at apply time
    return { kind: "faq_add", item: op.old as FaqItem };
  });
}

/** Resolves faq_remove ops created by inverse() (index -1) by matching the question text. */
export function resolveFaqRemovals(c: Content, ops: Op[]): Op[] {
  return ops.map((op) => {
    if (op.kind !== "faq_remove" || op.index !== -1) return op;
    const idx = (c["faq.json"] as FaqItem[]).findIndex((i) => i.q.pl === op.old?.q.pl);
    if (idx < 0) throw new EditError("Вопрос для отката уже удалён.");
    return { ...op, index: idx };
  });
}

export function describe(op: Op): string {
  if (op.kind === "set") return `${op.file} › ${op.path.join(".")}: «${(op.old ?? "").slice(0, 60)}» → «${op.value.slice(0, 60)}»`;
  if (op.kind === "faq_add") return `FAQ: добавлен вопрос «${op.item.q.ru}»`;
  return `FAQ: удалён вопрос «${op.old?.q.ru ?? op.index}»`;
}

export class EditError extends Error {}
