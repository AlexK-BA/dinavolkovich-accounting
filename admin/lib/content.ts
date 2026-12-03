/**
 * Generic content model shared by all providers.
 * A provider exposes its editable content as a JSON object: { [file]: any }.
 * Only existing string values can be changed; lists declared by the provider can get items added/removed.
 * Code, layout, styles and images are never part of this object.
 */
export type Content = Record<string, unknown>;
export type Path = (string | number)[];

export type Op =
  | { kind: "set"; file: string; path: Path; value: string; old?: string }
  | { kind: "list_add"; file: string; path: Path; item: unknown }
  | { kind: "list_remove"; file: string; path: Path; index: number; old?: unknown };

/** A list the provider allows to grow or shrink (e.g. FAQ). Items must have the same shape as existing ones. */
export interface EditableList { file: string; path: Path; label: string; maxItems: number }

export const MAX_TEXT = 2000;
export const MAX_OPS_PER_DRAFT = 60;

function walk(c: Content, file: string, path: Path): unknown {
  if (!(file in c)) throw new EditError(`Файл ${file} менять нельзя.`);
  let node: unknown = c[file];
  for (const seg of path) {
    if (node == null || typeof node !== "object" || !(seg in (node as object))) throw new EditError(`Нет такого места: ${file} ${JSON.stringify(path)}`);
    node = (node as Record<string | number, unknown>)[seg];
  }
  return node;
}

/** True when `item` has exactly the same structure (keys and value types) as `sample`, with non-empty strings. */
function sameShape(sample: unknown, item: unknown): boolean {
  if (typeof sample === "string") return typeof item === "string" && item.trim().length > 0 && item.length <= MAX_TEXT;
  if (Array.isArray(sample)) return Array.isArray(item) && item.length > 0 && item.length <= 50 && item.every((x) => sameShape(sample[0], x));
  if (sample && typeof sample === "object") {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const a = Object.keys(sample).sort(), b = Object.keys(item).sort();
    return a.length === b.length && a.every((k, i) => k === b[i] && sameShape((sample as any)[k], (item as any)[k]));
  }
  return false;
}

const sameList = (l: EditableList, file: string, path: Path) => l.file === file && JSON.stringify(l.path) === JSON.stringify(path);

/** Applies one operation in place and returns it with the previous value (for history and rollback). */
export function applyOp(c: Content, op: Op, lists: EditableList[] = []): Op {
  if (op.kind === "set") {
    if (!Array.isArray(op.path) || !op.path.length) throw new EditError("Пустой путь.");
    const holder = walk(c, op.file, op.path.slice(0, -1)) as Record<string | number, unknown>;
    const last = op.path[op.path.length - 1];
    if (holder == null || typeof holder !== "object" || typeof holder[last] !== "string") throw new EditError(`Менять можно только существующий текст: ${op.file} ${JSON.stringify(op.path)}`);
    if (typeof op.value !== "string" || !op.value.trim() || op.value.length > MAX_TEXT) throw new EditError("Текст пустой или слишком длинный.");
    const old = holder[last] as string;
    holder[last] = op.value;
    return { ...op, old };
  }
  const list = lists.find((l) => sameList(l, op.file, op.path));
  if (!list) throw new EditError("Этот список менять нельзя.");
  const arr = walk(c, op.file, op.path);
  if (!Array.isArray(arr)) throw new EditError("Это не список.");
  if (op.kind === "list_add") {
    if (arr.length >= list.maxItems) throw new EditError(`В «${list.label}» уже максимум элементов.`);
    if (arr.length && !sameShape(arr[0], op.item)) throw new EditError(`Новый элемент «${list.label}» должен быть заполнен так же, как остальные (все языки).`);
    arr.push(structuredClone(op.item));
    return op;
  }
  if (op.kind === "list_remove") {
    if (!Number.isInteger(op.index) || op.index < 0 || op.index >= arr.length) throw new EditError("Нет такого элемента.");
    const [old] = arr.splice(op.index, 1);
    return { ...op, old };
  }
  throw new EditError("Неизвестное действие.");
}

export function applyAll(c: Content, ops: Op[], lists: EditableList[] = []): Op[] {
  if (ops.length > MAX_OPS_PER_DRAFT) throw new EditError(`Слишком много правок в одном черновике (макс. ${MAX_OPS_PER_DRAFT}). Опубликуйте часть.`);
  return ops.map((op) => applyOp(c, op, lists));
}

/** Operations that undo applied ops. list_remove of an added item is resolved by value at apply time (index -1). */
export function inverse(applied: Op[]): Op[] {
  return [...applied].reverse().map((op): Op => {
    if (op.kind === "set") return { kind: "set", file: op.file, path: op.path, value: op.old ?? "" };
    if (op.kind === "list_add") return { kind: "list_remove", file: op.file, path: op.path, index: -1, old: op.item };
    return { kind: "list_add", file: op.file, path: op.path, item: op.old };
  });
}

export function resolveRemovals(c: Content, ops: Op[]): Op[] {
  return ops.map((op) => {
    if (op.kind !== "list_remove" || op.index !== -1) return op;
    const arr = walk(c, op.file, op.path) as unknown[];
    const idx = arr.findIndex((x) => JSON.stringify(x) === JSON.stringify(op.old));
    if (idx < 0) throw new EditError("Элемент для отката уже удалён или изменён.");
    return { ...op, index: idx };
  });
}

const short = (v: unknown) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return (s ?? "").replace(/\s+/g, " ").slice(0, 60);
};
export function describe(op: Op): string {
  if (op.kind === "set") return `${op.file} › ${op.path.join(".")}: «${short(op.old)}» → «${short(op.value)}»`;
  if (op.kind === "list_add") return `${op.file}: добавлен элемент «${short(op.item)}»`;
  return `${op.file}: удалён элемент «${short(op.old ?? op.index)}»`;
}

/** Text search over all string values (for the find_text tool). */
export function findText(c: Content, query: string, limit = 30): string {
  const q = query.toLowerCase(), out: string[] = [];
  const rec = (file: string, v: unknown, path: Path) => {
    if (out.length >= limit) return;
    if (typeof v === "string") { if (v.toLowerCase().includes(q) || path.join(".").toLowerCase().includes(q)) out.push(`${file} ${JSON.stringify(path)}: ${v.slice(0, 200)}`); }
    else if (Array.isArray(v)) v.forEach((x, i) => rec(file, x, [...path, i]));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) rec(file, x, [...path, k]);
  };
  for (const [f, v] of Object.entries(c)) rec(f, v, []);
  return out.join("\n") || "Ничего не найдено.";
}

export class EditError extends Error {}
