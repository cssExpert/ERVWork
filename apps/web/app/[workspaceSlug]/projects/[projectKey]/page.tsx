import { redirect } from "next/navigation";

export default async function ProjectIndex({ params }: PageProps<"/[workspaceSlug]/projects/[projectKey]">) {
  const { workspaceSlug, projectKey } = await params;
  redirect(`/${encodeURIComponent(workspaceSlug)}/projects/${encodeURIComponent(projectKey)}/board`);
}
