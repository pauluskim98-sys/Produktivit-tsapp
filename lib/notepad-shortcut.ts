export function isNotepadShortcut(event: KeyboardEvent) {
  if ((event.code !== "Space" && event.key !== " ") || event.isComposing || event.keyCode === 229 ||
      event.ctrlKey || event.altKey || event.metaKey) return false;
  const target = event.composedPath()[0];
  if (!(target instanceof Element)) return true;
  if (target.closest('textarea,select,[role="textbox"]') || (target instanceof HTMLElement && target.isContentEditable)) return false;
  if (target instanceof HTMLInputElement && !["button", "checkbox", "color", "file", "radio", "range", "reset", "submit"].includes(target.type)) return false;
  return true;
}
