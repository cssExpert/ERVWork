/** Leaves with a full page load, so nothing cached for the previous person or workspace survives. */
export function fullNavigation(path: string): void {
  window.location.assign(path);
}
