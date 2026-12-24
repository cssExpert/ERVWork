"use client";

import { ChartNoAxesCombined, ChartNoAxesGantt, LayoutDashboard, List, Lock, Settings2, SquareKanban, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@ervwork/ui/lib/utils";
import { ActiveMark } from "@/components/motion";
import { ProjectTile } from "@/features/issues/marks";

const VIEWS: [string, string, LucideIcon][] = [
  ["summary", "Summary", LayoutDashboard], ["board", "Board", SquareKanban], ["list", "List", List], ["timeline", "Timeline", ChartNoAxesGantt], ["reports", "Reports", ChartNoAxesCombined],
];

export function ProjectHeader({ workspace, project, canManage, children }: { workspace: string; project: { key: string; name: string; private: boolean; archived: boolean }; canManage: boolean; children?: ReactNode }) {
  const pathname = usePathname();
  const base = `/${workspace}/projects/${project.key}`;
  const tabs = canManage ? [...VIEWS, ["settings", "Settings", Settings2] as [string, string, LucideIcon]] : VIEWS;
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-5 border-b px-4 lg:h-14 lg:flex-nowrap lg:px-6">
      <div className="flex h-14 min-w-0 flex-1 items-center gap-2.5 lg:flex-none">
        <ProjectTile projectKey={project.key} size="lg" />
        <h1 className="truncate text-lg font-semibold tracking-tight">{project.name}</h1>
        {project.private && <Lock role="img" aria-label="Private project" className="size-3.5 shrink-0 text-muted-foreground" />}
        {project.archived && <span className="chip text-caution">Archived</span>}
      </div>
      <nav aria-label="Project" className="order-last flex h-11 w-full gap-1 overflow-x-auto lg:order-none lg:h-14 lg:w-auto lg:flex-1 lg:border-l lg:pl-4">
        {tabs.map(([path, label, Icon]) => {
          const active = pathname === `${base}/${path}`;
          return (
            <Link key={path} href={`${base}/${path}`} aria-current={active ? "page" : undefined} className={cn("relative my-auto flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5", active ? "font-medium text-selected-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
              {active && <ActiveMark group="project-view" className="absolute inset-0 rounded-md bg-selected" />}
              <Icon className="relative size-4" strokeWidth={1.75} aria-hidden="true" /><span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
      {children}
    </header>
  );
}
