"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PRODUCT_NAME } from "@ervwork/config/brand";
import { Button } from "@ervwork/ui/components/button";
import { totpCodeSchema } from "@ervwork/validation";
import { CopyButton, CopyField } from "@/components/copy-field";
import { FormError, TextField } from "@/components/fields";
import { useActionForm } from "@/components/use-action-form";
import { beginTwoFactorAction, confirmTwoFactorAction, disableTwoFactorAction } from "./actions";

export function TwoFactorSettings({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<{ secret: string; qr: string }>();
  const [codes, setCodes] = useState<string[]>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();

  if (codes) {
    return (
      <div role="status" className="max-w-md space-y-3">
        <p>Two-factor authentication is on. Keep these recovery codes somewhere safe. Each one signs you in once if you lose your device, and they will not be shown again.</p>
        <ul aria-label="Recovery codes" className="grid w-fit grid-cols-2 gap-x-8 gap-y-1 border-y py-3 font-mono text-[13px]">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
        <div className="flex gap-2"><CopyButton value={codes.join("\n")} label="Copy codes" /><Button size="sm" onClick={() => { setCodes(undefined); setSetup(undefined); router.refresh(); }}>I have saved them</Button></div>
      </div>
    );
  }
  if (enabled) return <DisableForm />;
  if (setup) return <ConfirmForm setup={setup} onDone={setCodes} />;
  return (
    <div className="space-y-3">
      <FormError message={error} />
      <p className="max-w-prose text-muted-foreground">After your password, you will also enter a code from an authenticator app.</p>
      <Button disabled={pending} onClick={() => start(async () => {
        const result = await beginTwoFactorAction().catch(() => ({ ok: false as const, message: "The server could not be reached. Try again." }));
        if (result.ok) setSetup(result.data);
        else setError(result.message);
      })}>Turn on two-factor</Button>
    </div>
  );
}

function ConfirmForm({ setup, onDone }: { setup: { secret: string; qr: string }; onDone: (codes: string[]) => void }) {
  const f = useActionForm({ schema: totpCodeSchema, defaultValues: { code: "" }, action: confirmTwoFactorAction, onSuccess: onDone });
  return (
    <div className="max-w-md space-y-4">
      <p>Scan this with your authenticator app, then enter the code it shows.</p>
      <Image src={setup.qr} alt={`QR code that adds ${PRODUCT_NAME} to an authenticator app`} width={200} height={200} unoptimized className="rounded-sm border" />
      <div className="space-y-1.5"><p className="text-[13px] text-muted-foreground">Or type this key into the app:</p><CopyField label="Setup key" value={setup.secret} /></div>
      <form onSubmit={f.submit} noValidate className="space-y-4">
        <FormError message={f.rootError} />
        <TextField label="Code" inputMode="numeric" autoComplete="one-time-code" className="max-w-40 tracking-widest" error={f.errors.code} {...f.register("code")} />
        <Button type="submit" disabled={f.pending}>Confirm code</Button>
      </form>
    </div>
  );
}

function DisableForm() {
  const router = useRouter();
  const f = useActionForm({ schema: totpCodeSchema, defaultValues: { code: "" }, action: disableTwoFactorAction, onSuccess: () => { toast.success("Two-factor is off"); router.refresh(); } });
  return (
    <form onSubmit={f.submit} noValidate className="max-w-md space-y-4">
      <p><span className="font-medium text-positive">On.</span> To turn it off, enter a current code or a recovery code.</p>
      <FormError message={f.rootError} />
      <TextField label="Code" autoComplete="one-time-code" className="max-w-48 tracking-widest" error={f.errors.code} {...f.register("code")} />
      <Button type="submit" variant="outline" disabled={f.pending}>Turn off two-factor</Button>
    </form>
  );
}
