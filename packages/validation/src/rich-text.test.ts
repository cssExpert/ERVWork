import { describe, expect, it } from "vitest";
import { cleanDoc, docText, richText, safeHref, textDoc } from "./rich-text";

const p = (...content: object[]) => ({ type: "paragraph", content });
const doc = (...content: object[]) => ({ type: "doc", content });
const text = (value: string, ...marks: object[]) => ({ type: "text", text: value, marks });
const id = "0190a7a0-0000-7000-8000-000000000001";

describe("formatted text", () => {
  it("keeps only addresses that open a page or an email", () => {
    for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", " javascript:alert(1)", "data:text/html,x", "/relative", "", null]) expect(safeHref(bad)).toBeNull();
    for (const good of ["https://example.test/a", "mailto:a@example.test"]) expect(safeHref(good)).toBe(good);
    expect(cleanDoc(doc(p(text("click", { type: "link", attrs: { href: "javascript:alert(1)" } }, { type: "bold" })))))
      .toEqual(doc(p({ type: "text", text: "click", marks: [{ type: "bold" }] })));
  });

  it("drops unknown attributes and refuses unknown or misplaced nodes", () => {
    expect(cleanDoc(doc({ type: "heading", attrs: { level: 9, onclick: "x", style: "y" }, content: [text("a")] }))).toEqual(doc({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "a" }] }));
    for (const bad of [doc({ type: "iframe" }), doc(text("loose")), doc(p(p())), doc({ type: "image", attrs: { id: "../../etc" } }), doc({ type: "constructor" }), { type: "paragraph" }, [], 4]) expect(cleanDoc(bad)).toBeNull();
  });

  it("refuses nesting deep enough to exhaust the server", () => {
    let node: object = p(text("x"));
    for (let i = 0; i < 20_000; i++) node = { type: "blockquote", content: [node] };
    expect(cleanDoc(doc(node))).toBeNull();
  });

  it("derives readable plain text", () => {
    const value = doc(p(text("Hi "), { type: "mention", attrs: { id, label: "Meera" } }), { type: "bulletList", content: [{ type: "listItem", content: [p(text("one"))] }] }, { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p(text("two"))] }] });
    expect(docText(cleanDoc(value)!)).toBe("Hi @Meera\n- one\n[x] two");
    expect(docText(textDoc("a\n\nb"))).toBe("a\n\nb");
  });

  it("applies limits to text and documents alike", () => {
    const schema = richText(10, { required: true });
    expect(schema.parse(" hello ")).toEqual({ text: "hello", doc: null });
    for (const bad of ["", doc(p()), "x".repeat(11), doc(p(text("x".repeat(11)))), 5]) expect(schema.safeParse(bad).success).toBe(false);
  });
});
