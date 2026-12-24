export const EDITOR_ESCAPE = "editor-escape";

/** For panels and dialogs: the first Escape closes the @ list or leaves the editor, so unsaved writing is not thrown away. */
export function leaveEditorFirst(event: KeyboardEvent) {
  const editor = event.target instanceof Element && event.target.closest("[data-editor]");
  if (!editor) return;
  event.preventDefault();
  editor.dispatchEvent(new Event(EDITOR_ESCAPE));
}
