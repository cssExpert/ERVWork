"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Select } from "@ervwork/ui/components/select";
import { changeRoleAction } from "./actions";
import { roleOptions, type RoleOption } from "./role-options";

/** Changes at once and falls back to the previous role if the server refuses. */
export function RoleSelect({ slug, member, roles }: { slug: string; member: { id: string; name: string; roleRef: string }; roles: RoleOption[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [value, setValue] = useOptimistic(member.roleRef);
  return (
    <Select aria-label={`Role of ${member.name}`} className="w-52" options={roleOptions(roles)} value={value} disabled={pending} onValueChange={(role) => {
      start(async () => {
        setValue(role);
        const result = await changeRoleAction(slug, { id: member.id, role }).catch(() => ({ ok: false as const, message: "The server could not be reached. Try again." }));
        if (result.ok) toast.success(`Role of ${member.name} changed`);
        else toast.error(result.message);
        router.refresh();
      });
    }} />
  );
}
