import { redirect } from "next/navigation";

export default async function WorkspaceIndex({ params }: PageProps<"/[workspaceSlug]">) {
  redirect(`/${encodeURIComponent((await params).workspaceSlug)}/dashboard`);
}
