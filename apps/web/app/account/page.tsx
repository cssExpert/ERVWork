import { Page, PageHeader, Row } from "@/components/page";
import { ProfileForm } from "@/features/account/forms";
import { requireIdentity } from "@/lib/session";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { user } = await requireIdentity();
  const zones = [...new Set(["UTC", user.timeZone, ...Intl.supportedValuesOf("timeZone")])];
  return (
    <Page>
      <PageHeader title="Profile" description={user.email} />
      <Row margin="Details"><ProfileForm user={{ name: user.name, timeZone: user.timeZone }} zones={zones} /></Row>
    </Page>
  );
}
