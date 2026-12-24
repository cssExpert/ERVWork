"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@ervwork/ui/components/button";
import { ColorPicker } from "@ervwork/ui/components/color-picker";
import { Switch } from "@ervwork/ui/components/switch";
import { createWorkspaceSchema, deleteWorkspaceSchema, suggestSlug, updateWorkspaceSchema } from "@ervwork/validation";
import { FormError, TextField } from "@/components/fields";
import { useActionForm } from "@/components/use-action-form";
import { createWorkspaceAction, deleteWorkspaceAction, securityPolicyAction, updateWorkspaceAction } from "./actions";
import { fullNavigation } from "@/lib/full-navigation";

export function CreateWorkspaceForm({ host }: { host: string }) {
  const f = useActionForm({
    schema: createWorkspaceSchema,
    defaultValues: { name: "", slug: "" },
    action: createWorkspaceAction,
    onSuccess: ({ slug }) => fullNavigation(`/${slug}/dashboard`),
  });
  const name = f.register("name", {
    onChange: (e) => { if (!f.formState.dirtyFields.slug) f.setValue("slug", suggestSlug(e.target.value)); },
  });
  return (
    <form onSubmit={f.submit} noValidate className="space-y-5">
      <FormError message={f.rootError} />
      <TextField label="Name" hint="Usually your company or department." autoComplete="organization" error={f.errors.name} {...name} />
      <TextField label="Address" hint={`${host}/${f.watch("slug") || "your-workspace"}`} autoCapitalize="none" spellCheck={false} error={f.errors.slug} {...f.register("slug")} />
      <Button type="submit" size="lg" disabled={f.pending}>Create workspace</Button>
    </form>
  );
}

export function GeneralForm({ workspace }: { workspace: { name: string; slug: string; accentColor: string } }) {
  const router = useRouter();
  const f = useActionForm({
    schema: updateWorkspaceSchema,
    defaultValues: workspace,
    action: (input) => updateWorkspaceAction(workspace.slug, input),
    onSuccess: ({ slug }) => { toast.success("Workspace saved"); if (slug !== workspace.slug) router.replace(`/${slug}/settings/general`); router.refresh(); },
  });
  const accent = f.watch("accentColor") ?? "";
  return (
    <form onSubmit={f.submit} noValidate className="max-w-md space-y-5">
      <FormError message={f.rootError} />
      <TextField label="Name" error={f.errors.name} {...f.register("name")} />
      <TextField label="Address" hint="Changing this breaks existing links to the workspace." autoCapitalize="none" spellCheck={false} error={f.errors.slug} {...f.register("slug")} />
      <div className="relative">
        <TextField label="Accent colour" hint="Used for buttons, links and the current page." placeholder="Default" spellCheck={false} className="pl-11" error={f.errors.accentColor} {...f.register("accentColor")} />
        <span className="absolute top-[1.8125rem] left-2 max-sm:top-[2.0625rem]"><ColorPicker label="Choose an accent colour" fallback="#4f46e5" value={accent} onChange={(color) => f.setValue("accentColor", color, { shouldDirty: true, shouldValidate: true })} /></span>
      </div>
      <Button type="submit" disabled={f.pending || !f.formState.isDirty}>Save changes</Button>
    </form>
  );
}

export function DeleteWorkspaceForm({ slug }: { slug: string }) {
  const f = useActionForm({ schema: deleteWorkspaceSchema, defaultValues: { confirm: "" }, action: (input) => deleteWorkspaceAction(slug, input), onSuccess: () => fullNavigation("/") });
  return (
    <form onSubmit={f.submit} noValidate className="max-w-md space-y-4">
      <FormError message={f.rootError} />
      <TextField label={`Type ${slug} to confirm`} autoComplete="off" autoCapitalize="none" error={f.errors.confirm} {...f.register("confirm")} />
      <Button type="submit" variant="destructive" disabled={f.pending || f.watch("confirm") !== slug}>Delete workspace</Button>
    </form>
  );
}

export function TwoFactorPolicy({ slug, required }: { slug: string; required: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [checked, setChecked] = useOptimistic(required);
  return (
    <Switch aria-label="Require two-factor authentication" checked={checked} disabled={pending} onCheckedChange={(next) => start(async () => {
      setChecked(next);
      const result = await securityPolicyAction(slug, { requireTwoFactor: next }).catch(() => ({ ok: false as const, message: "The server could not be reached. Try again." }));
      if (result.ok) toast.success(next ? "Two-factor is now required" : "Two-factor is now optional");
      else toast.error(result.message);
      router.refresh();
    })} />
  );
}
