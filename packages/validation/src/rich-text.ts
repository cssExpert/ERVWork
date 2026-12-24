import { z } from "zod";

/** Formatted text is stored as a tree of known nodes, never as HTML. `cleanDoc` decides what a tree may contain. */
export interface RichMark { type: string; attrs?: Record<string, string> }
export interface RichNode { type: string; attrs?: Record<string, string | number | boolean | null>; content?: RichNode[]; marks?: RichMark[]; text?: string }
export interface RichDoc { type: "doc"; content: RichNode[] }
/** `text` is the same content without formatting, for search, emails and the API. A null `doc` means plain text only. */
export interface RichValue { text: string; doc: RichDoc | null }

const INLINE = ["text", "hardBreak", "mention"];
const BLOCK = ["paragraph", "heading", "bulletList", "orderedList", "taskList", "blockquote", "codeBlock", "horizontalRule", "image"];
const CHILDREN: Record<string, readonly string[]> = {
  doc: BLOCK, paragraph: INLINE, heading: INLINE, codeBlock: ["text"], blockquote: BLOCK, bulletList: ["listItem"], orderedList: ["listItem"], taskList: ["taskItem"],
  listItem: BLOCK, taskItem: BLOCK, horizontalRule: [], hardBreak: [], mention: [], image: [], text: [],
};
const MARKS = ["bold", "italic", "strike", "underline", "code", "link"];
const MAX_DEPTH = 24;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const whole = (value: unknown, min: number, max: number, otherwise: number) => (Number.isInteger(value) && (value as number) >= min && (value as number) <= max ? (value as number) : otherwise);

/** Only addresses that open a page or an email. `javascript:` and the like never pass. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    return ["http:", "https:", "mailto:"].includes(new URL(value).protocol) ? value : null;
  } catch {
    return null;
  }
}

class Unsupported extends Error {}

function attrsOf(type: string, raw: Raw): RichNode["attrs"] {
  if (type === "heading") return { level: whole(raw.level, 1, 3, 2) };
  if (type === "orderedList") return { start: whole(raw.start, 0, 99_999, 1) };
  if (type === "taskItem") return { checked: raw.checked === true };
  if (type === "codeBlock") return { language: typeof raw.language === "string" && /^[\w+#-]{1,30}$/.test(raw.language) ? raw.language : null };
  if (type === "mention" || type === "image") {
    if (typeof raw.id !== "string" || !UUID.test(raw.id)) throw new Unsupported();
    if (type === "mention") return { id: raw.id, label: String(raw.label ?? "").slice(0, 80) };
    return { id: raw.id, alt: String(raw.alt ?? "").slice(0, 200), width: whole(raw.width, 1, 100_000, 640), height: whole(raw.height, 1, 100_000, 360) };
  }
  return undefined;
}

function cleanNode(raw: unknown, parent: string, depth: number): RichNode {
  if (!isObject(raw) || typeof raw.type !== "string" || !CHILDREN[parent]!.includes(raw.type) || depth > MAX_DEPTH) throw new Unsupported();
  const { type } = raw;
  if (type === "text") {
    if (typeof raw.text !== "string" || !raw.text) throw new Unsupported();
    const marks: RichMark[] = [];
    for (const mark of Array.isArray(raw.marks) && parent !== "codeBlock" ? raw.marks : []) {
      if (!isObject(mark) || typeof mark.type !== "string" || !MARKS.includes(mark.type) || marks.some((m) => m.type === mark.type)) continue;
      if (mark.type !== "link") marks.push({ type: mark.type });
      else {
        const href = safeHref(isObject(mark.attrs) ? mark.attrs.href : null);
        if (href) marks.push({ type: "link", attrs: { href } });
      }
    }
    return { type, text: raw.text, ...(marks.length && { marks }) };
  }
  const attrs = attrsOf(type, isObject(raw.attrs) ? raw.attrs : {});
  const content = Array.isArray(raw.content) ? raw.content.map((child) => cleanNode(child, type, depth + 1)) : [];
  return { type, ...(attrs && { attrs }), ...(content.length && { content }) };
}

/** Rebuilds a document from the parts this application knows. Null if it holds anything else. */
export function cleanDoc(raw: unknown): RichDoc | null {
  if (!isObject(raw) || raw.type !== "doc" || !Array.isArray(raw.content)) return null;
  try {
    return { type: "doc", content: raw.content.map((child) => cleanNode(child, "doc", 1)) };
  } catch (error) {
    if (error instanceof Unsupported) return null;
    throw error;
  }
}

function plain(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  if (node.type === "mention") return `@${node.attrs?.label}`;
  if (node.type === "image") return `[${node.attrs?.alt || "image"}]`;
  const inline = ["paragraph", "heading", "codeBlock"].includes(node.type);
  const inside = (node.content ?? []).map(plain).join(inline ? "" : "\n");
  return node.type === "listItem" ? `- ${inside}` : node.type === "taskItem" ? `[${node.attrs?.checked ? "x" : " "}] ${inside}` : inside;
}
export const docText = (doc: RichDoc) => doc.content.map(plain).join("\n").trim();

/** Plain text from before formatting existed, as a document an editor can open. */
export const textDoc = (text: string): RichDoc => ({ type: "doc", content: text.split("\n").map((line) => ({ type: "paragraph", ...(line && { content: [{ type: "text", text: line }] }) })) });

const idsOf = (type: string) => (doc: RichDoc | null): string[] => {
  const found = new Set<string>();
  const visit = (node: RichNode) => { if (node.type === type) found.add(String(node.attrs?.id)); node.content?.forEach(visit); };
  doc?.content.forEach(visit);
  return [...found];
};
export const mentionIds = idsOf("mention");
export const pictureIds = idsOf("image");

/** Gives every mention its real name. Anyone not in `names` becomes ordinary text. */
export function nameMentions(doc: RichDoc, names: ReadonlyMap<string, string>): RichDoc {
  const visit = (node: RichNode): RichNode => {
    if (node.type !== "mention") return node.content ? { ...node, content: node.content.map(visit) } : node;
    const name = names.get(String(node.attrs?.id));
    return name ? { ...node, attrs: { id: node.attrs!.id!, label: name } } : { type: "text", text: `@${node.attrs?.label}` };
  };
  return { type: "doc", content: doc.content.map(visit) };
}

export const MAX_MENTIONS = 20;

/** Accepts plain text or an editor document. */
export const richText = (max: number, options: { required?: boolean } = {}) =>
  z.unknown().transform((raw, context): RichValue => {
    const fail = (message: string) => { context.addIssue({ code: "custom", message }); return z.NEVER; };
    const doc = typeof raw === "string" || raw === undefined ? null : cleanDoc(raw);
    if (!doc && typeof raw !== "string" && raw !== undefined) return fail("That formatting is not supported");
    const text = doc ? docText(doc) : ((raw as string | undefined) ?? "").trim();
    if (text.length > max || (doc && JSON.stringify(doc).length > max * 8 + 10_000)) return fail(`Use at most ${max.toLocaleString("en-GB")} characters`);
    if (options.required && !text) return fail("Write something first");
    if (mentionIds(doc).length > MAX_MENTIONS) return fail(`Mention at most ${MAX_MENTIONS} people`);
    return { text, doc: text ? doc : null };
  });
