export const EDITOR_ESCAPE = "editor-escape";

/**
 * For panels and dialogs that hold writing. An Escape pressed in something opened on top, such as a picture or a menu,
 * is not theirs: focus gets there a moment before that layer starts to handle the key. In an editor, the first Escape
 * closes the @ list or leaves the editor, so unsaved writing is not thrown away.
 */
export function guardEscape(event: KeyboardEvent, own: HTMLElement | null) {
  if (!(event.target instanceof Element)) return;
  const layer = event.target.closest('[role="dialog"], [role="alertdialog"], [role="menu"]');
  if (layer && own && !own.contains(layer)) return event.preventDefault();
  const editor = event.target.closest("[data-editor]");
  if (!editor) return;
  event.preventDefault();
  editor.dispatchEvent(new Event(EDITOR_ESCAPE));
}
