import { mergeAttributes, Node } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Mention from "@tiptap/extension-mention";
import { Placeholder } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";
import { safeHref } from "@ervwork/validation";
import type { MentionMenu } from "./mention-menu";

/** A picture attached to the issue. Pictures from other sites are not accepted, so nothing here can track a reader. */
const Picture = (src: (id: string) => string) =>
  Node.create({
    name: "image", group: "block", atom: true, draggable: true,
    addAttributes: () => ({ id: { default: null }, alt: { default: "" }, width: { default: 640 }, height: { default: 360 } }),
    parseHTML: () => [{ tag: "img[data-file]", getAttrs: (element) => ({ id: element.getAttribute("data-file") }) }],
    renderHTML: ({ HTMLAttributes: { id, ...rest } }) => ["img", mergeAttributes(rest, { "data-file": id, src: src(id) })],
  });

/** The same nodes and marks that `cleanDoc` in the validation package accepts. */
export const extensions = (options: { menu: MentionMenu; placeholder: string; src: (id: string) => string }) => [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, defaultProtocol: "https", isAllowedUri: (url) => safeHref(/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`) !== null } }),
  TaskList,
  TaskItem.configure({ nested: true, a11y: { checkboxLabel: (node) => `Done: ${node.textContent || "empty item"}` } }),
  Placeholder.configure({ placeholder: options.placeholder }),
  Picture(options.src),
  Mention.configure({
    HTMLAttributes: { class: "mention" },
    suggestion: {
      items: () => [],
      render: () => ({
        onStart: (props) => options.menu.start(props), onUpdate: (props) => options.menu.update(props),
        onKeyDown: ({ event }) => options.menu.key(event), onExit: () => options.menu.exit(),
      }),
    },
  }),
];
