export function fileUrl(workspace: string, id: string, kind?: "preview" | "download"): string {
  return `/api/internal/files/${id}?${new URLSearchParams({ workspace, ...(kind && { [kind]: "" }) })}`;
}
