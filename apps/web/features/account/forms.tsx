"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@ervwork/ui/components/button";
import { accessTokenSchema, changePasswordSchema, profileSchema } from "@ervwork/validation";
import { CopyField } from "@/components/copy-field";
import { FormError, SelectField, TextField } from "@/components/fields";
import { useActionForm } from "@/components/use-action-form";
import { changePasswordAction, createTokenAction, updateProfileAction } from "./actions";

export function ProfileForm({ user, zones }: { user: { name: string; timeZone: string }; zones: string[] }) {
  const router = useRouter();
  const f = useActionForm({ schema: profileSchema, defaultValues: user, action: updateProfileAction, onSuccess: () => { toast.success("Profile saved"); router.refresh(); } });
  return (
    <form onSubmit={f.submit} noValidate className="max-w-md space-y-5">
      <FormError message={f.rootError} />
      <TextField label="Name" autoComplete="name" error={f.errors.name} {...f.register("name")} />
      <SelectField label="Time zone" hint="Dates and times are shown in this zone." error={f.errors.timeZone} options={zones.map((z) => ({ value: z, label: z.replaceAll("_", " ") }))} {...f.choice("timeZone")} />
      <Button type="submit" disabled={f.pending}>Save profile</Button>
    </form>
  );
}

export function PasswordForm() {
  const router = useRouter();
  const f = useActionForm({ schema: changePasswordSchema, defaultValues: { current: "", next: "" }, action: changePasswordAction, onSuccess: () => { toast.success("Password changed. Other sessions were signed out."); f.reset(); router.refresh(); } });
  return (
    <form onSubmit={f.submit} noValidate className="max-w-md space-y-4">
      <FormError message={f.rootError} />
      <TextField label="Current password" type="password" autoComplete="current-password" error={f.errors.current} {...f.register("current")} />
      <TextField label="New password" type="password" autoComplete="new-password" hint="At least 12 characters." error={f.errors.next} {...f.register("next")} />
      <Button type="submit" variant="outline" disabled={f.pending}>Change password</Button>
    </form>
  );
}

export function TokenForm({ workspaces }: { workspaces: { id: string; name: string }[] }) {
  const router = useRouter();
  const [token, setToken] = useState<string>();
  const f = useActionForm({
    schema: accessTokenSchema,
    defaultValues: { organizationId: workspaces[0]?.id ?? "", name: "", scope: "READ", days: "90" },
    action: createTokenAction,
    onSuccess: (created) => { setToken(created); f.reset(); router.refresh(); },
  });
  return (
    <div className="max-w-md space-y-5">
      {token && <div role="status" className="space-y-2 border-l-2 border-positive pl-3"><p>Copy your token now. It will not be shown again.</p><CopyField label="Access token" value={token} /></div>}
      <form onSubmit={f.submit} noValidate className="space-y-4">
        <FormError message={f.rootError} />
        <TextField label="Name" hint="What it is for, such as “Release script”." error={f.errors.name} {...f.register("name")} />
        <SelectField label="Workspace" error={f.errors.organizationId} options={workspaces.map((w) => ({ value: w.id, label: w.name }))} {...f.choice("organizationId")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Access" error={f.errors.scope} options={[{ value: "READ", label: "Read" }, { value: "WRITE", label: "Read and write" }]} {...f.choice("scope")} />
          <SelectField label="Expires after" error={f.errors.days} options={[{ value: "30", label: "30 days" }, { value: "90", label: "90 days" }, { value: "365", label: "1 year" }]} {...f.choice("days")} />
        </div>
        <Button type="submit" disabled={f.pending}>Create token</Button>
      </form>
    </div>
  );
}
