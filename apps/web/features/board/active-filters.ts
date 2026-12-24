export const FILTER_KEYS = ["q", "assignee", "type", "priority", "status"] as const;

/** The filters in an address, in a fixed order so they can be compared. Used on the server and in the browser. */
export function activeFilters(params: { get(key: string): string | null }): Record<string, string> {
  return Object.fromEntries(FILTER_KEYS.flatMap((key) => (params.get(key) ? [[key, params.get(key)!]] : [])));
}
