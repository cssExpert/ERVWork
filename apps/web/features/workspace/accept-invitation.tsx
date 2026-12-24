"use client";

import { useState, useTransition } from "react";
import { Button } from "@ervwork/ui/components/button";
import { FormError } from "@/components/fields";
import { acceptInvitationAction } from "./actions";
import { fullNavigation } from "@/lib/full-navigation";

export function AcceptInvitation({ token }: { token: string }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-4">
      <FormError message={error} />
      <Button size="lg" disabled={pending} onClick={() => start(async () => {
        const result = await acceptInvitationAction({ token }).catch(() => ({ ok: false as const, message: "The server could not be reached. Try again." }));
        if (result.ok) fullNavigation(`/${result.data.slug}/dashboard`);
        else setError(result.message);
      })}>Join workspace</Button>
    </div>
  );
}
