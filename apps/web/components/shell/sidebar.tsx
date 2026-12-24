"use client";

import { Plus } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@ervwork/ui/components/button";
import { cn } from "@ervwork/ui/lib/utils";
import { ActiveMark } from "@/components/motion";
import { ProjectTile } from "@/features/issues/marks";
import { useUi } from "@/stores/ui";
import { AREAS, areaOf, visibleNavigation, type NavItem } from "./navigation";
import type { ShellData } from "./types";

/** The narrow column on the left: one entry per area of the product. */
export function Rail({ data }: { data: ShellData }) {
  const items = visibleNavigation(data.permissions);
  const current = areaOf(usePathname(), data.workspace.slug);
  return (
    <nav aria-label="Areas" className="flex w-[4.75rem] shrink-0 flex-col gap-4 px-2 pt-2">
      {AREAS.map((area) => {
        const first = items.find((item) => item.area === area.key);
        return first && (
          <Link key={area.key} href={`/${data.workspace.slug}/${first.path}`} aria-current={current === area.key ? "true" : undefined} className="rail-item rounded-md">
            <span className="relative">{current === area.key && <ActiveMark group="rail" className="absolute inset-0 rounded-md bg-card shadow-xs" />}<area.icon className="relative size-[1.125rem]" aria-hidden="true" /></span>{area.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** The pages of one area. On a phone it lists every area, because there is no rail. */
export function Panel({ data, everything = false, onNavigate }: { data: ShellData; everything?: boolean; onNavigate?: () => void }) {
  const items = visibleNavigation(data.permissions);
  const current = areaOf(usePathname(), data.workspace.slug);
  const openDialog = useUi((s) => s.openDialog);
  const areas = everything ? AREAS.filter((a) => items.some((i) => i.area === a.key)) : AREAS.filter((a) => a.key === current);
  const canCreateProject = data.permissions.includes("project.create");
  return (
    <nav aria-label="Workspace" className="flex h-full flex-col gap-6 overflow-y-auto p-3">
      {areas.map((area) => (
        <div key={area.key} className="space-y-0.5">
          <h2 className={cn("px-2.5 pb-2", everything ? "text-xs font-medium text-muted-foreground" : "pt-1 text-[15px] font-semibold")}>{area.label}</h2>
          {area.key === "work" && data.projects.length > 0 && data.permissions.includes("issue.create") && (
            <Button variant="secondary" className="mb-2 w-full justify-start px-2.5" onClick={() => { onNavigate?.(); openDialog("issue"); }}>
              <Plus aria-hidden="true" /> New issue <kbd aria-hidden="true" className="ml-auto font-sans text-xs text-muted-foreground">C</kbd>
            </Button>
          )}
          <ul className="space-y-0.5">{items.filter((i) => i.area === area.key).map((item) => <li key={item.path}><NavLink {...{ item, onNavigate }} slug={data.workspace.slug} /></li>)}</ul>
          {area.key === "work" && data.permissions.includes("project.view") && <Projects {...{ data, onNavigate, canCreateProject }} />}
        </div>
      ))}
    </nav>
  );
}

function Projects({ data, canCreateProject, onNavigate }: { data: ShellData; canCreateProject: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const openDialog = useUi((s) => s.openDialog);
  const base = `/${data.workspace.slug}`;
  return (
    <div className="pt-5">
      <div className="flex h-7 items-center justify-between pr-1 pl-2.5">
        <h3 className="text-[13px] font-medium text-muted-foreground">Projects</h3>
        {canCreateProject && <Button variant="ghost" size="icon-xs" aria-label="Create a project" onClick={() => { onNavigate?.(); openDialog("project"); }}><Plus /></Button>}
      </div>
      <ul className="mt-1 space-y-0.5">
        {data.projects.slice(0, 20).map((p) => {
          const active = pathname.startsWith(`${base}/projects/${p.key}/`) || pathname.startsWith(`${base}/issues/${p.key}-`);
          return <li key={p.id}><Link href={`${base}/projects/${p.key}/board`} onClick={onNavigate} aria-current={active ? "page" : undefined} className="nav-item"><ProjectTile projectKey={p.key} /><span className="truncate">{p.name}</span><Pending /></Link></li>;
        })}
      </ul>
    </div>
  );
}

function NavLink({ item, slug, onNavigate }: { item: NavItem; slug: string; onNavigate?: () => void }) {
  const href = `/${slug}/${item.path}`;
  const pathname = usePathname();
  // Inside a project, the project itself is marked, not the list of projects.
  const active = pathname === href || (item.path !== "projects" && pathname.startsWith(`${href}/`));
  return (
    <Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className="nav-item">
      <item.icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />{item.label}<Pending />
    </Link>
  );
}

/** Shows that a slow page is on its way. Pages themselves do not stream, so a missing one can answer 404. */
function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" className="absolute inset-x-2.5 bottom-0.5 h-0.5 animate-pulse rounded-full bg-link delay-150"><span className="sr-only">Loading</span></span> : null;
}
