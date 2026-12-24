"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/account", "Profile"], ["/account/security", "Security"], ["/account/tokens", "Access tokens"]] as const;

export function AccountNav() {
  const pathname = usePathname();
  return <nav aria-label="Account" className="flex gap-1">{LINKS.map(([href, label]) => <Link key={href} href={href} className="nav-item" aria-current={pathname === href ? "page" : undefined}>{label}</Link>)}</nav>;
}
