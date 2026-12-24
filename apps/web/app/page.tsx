import { redirect } from "next/navigation";
import { listOrganizations } from "@ervwork/core";
import { requireIdentity } from "@/lib/session";

/** Sends people to their workspace. The public landing page will take over this route. */
export default async function Home() {
  const { user } = await requireIdentity();
  const [first] = await listOrganizations(user.id);
  redirect(first ? `/${first.slug}/dashboard` : "/onboarding");
}
