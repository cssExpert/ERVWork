"use client";

import { useTheme } from "next-themes";
import Link from "next/link";
import { startTransition } from "react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@ervwork/ui/components/dropdown-menu";
import { signOutAction } from "@/features/auth/actions";
import { Person } from "@/features/issues/marks";

export function UserMenu({ user }: { user: { name: string; email: string } }) {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="rounded-full">
          <span aria-hidden="true"><Person name={user.name} /></span>
          <span className="sr-only">{user.name}, account menu</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel><span className="block truncate">{user.name}</span><span className="block truncate font-normal text-muted-foreground">{user.email}</span></DropdownMenuLabel>
        <DropdownMenuItem asChild><Link href="/account">Your account</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup aria-label="Theme" value={theme} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light">Light theme</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">Dark theme</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">Match system</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => startTransition(() => signOutAction())}>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
