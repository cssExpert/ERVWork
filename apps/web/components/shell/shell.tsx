"use client";

import { Menu, PanelLeft, Search } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@ervwork/ui/components/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@ervwork/ui/components/sheet";
import { PageMotion, Reveal } from "@/components/motion";
import { CreateIssueDialog } from "@/features/issues/create-dialog";
import { InviteDialog } from "@/features/people/invite-dialog";
import { CreateProjectDialog } from "@/features/projects/create-dialog";
import { TeamDialog } from "@/features/teams/team-dialog";
import { useUi } from "@/stores/ui";
import { CommandPalette } from "./command-palette";
import { QuickCreate } from "./quick-create";
import { Panel, Rail } from "./sidebar";
import type { ShellData } from "./types";
import { UserMenu } from "./user-menu";
import { WorkspaceSwitcher } from "./workspace-switcher";

/** A top bar and a rail on the frame, with the panel and the page on one white surface inside it. */
export function Shell({ data, roles, startCollapsed, children }: { data: ShellData; roles: { value: string; label: string }[]; startCollapsed: boolean; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const [drawer, setDrawer] = useState(false);
  const setPalette = useUi((s) => s.setPalette);
  const toggle = () => {
    document.cookie = `sidebar=${collapsed ? "open" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
    setCollapsed(!collapsed);
  };
  return (
    <div className="flex h-dvh flex-col bg-chrome">
      <a href="#content" className="skip-link">Skip to content</a>
      <header className="grid h-13 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-2.5 md:grid-cols-[minmax(0,1fr)_minmax(0,28rem)_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-1">
          <Sheet open={drawer} onOpenChange={setDrawer}>
            <SheetTrigger asChild><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation"><Menu /></Button></SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 pt-6" aria-describedby={undefined}>
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <Panel data={data} everything onNavigate={() => setDrawer(false)} />
            </SheetContent>
          </Sheet>
          <WorkspaceSwitcher data={data} />
          <Button variant="ghost" size="icon" className="hidden text-muted-foreground lg:inline-flex" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}><PanelLeft /></Button>
        </div>
        <button type="button" aria-keyshortcuts="Meta+K Control+K" onClick={() => setPalette(true)} className="hidden h-8 items-center gap-2 rounded-md border bg-card px-2.5 text-left text-muted-foreground shadow-[0_1px_2px_rgb(16_24_40/0.05)] hover:border-input md:flex">
          <Search className="size-4 shrink-0" aria-hidden="true" /><span className="flex-1 truncate">Search {data.workspace.name}</span><kbd aria-hidden="true" className="font-sans text-xs">⌘K</kbd>
        </button>
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="icon" className="md:hidden" aria-label="Search" onClick={() => setPalette(true)}><Search /></Button>
          <QuickCreate permissions={data.permissions} hasProjects={data.projects.length > 0} />
          <UserMenu user={data.user} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 lg:pr-2 lg:pb-2">
        <div className="hidden lg:block"><Rail data={data} /></div>
        <div className="flex min-w-0 flex-1 overflow-hidden border-t bg-background lg:rounded-xl lg:border">
          <Reveal show={!collapsed} axis="x" className="hidden shrink-0 lg:block"><aside className="h-full w-60 border-r"><Panel data={data} /></aside></Reveal>
          <main id="content" tabIndex={-1} className="relative min-w-0 flex-1 overflow-y-auto outline-none"><PageMotion>{children}</PageMotion></main>
        </div>
      </div>
      <CommandPalette data={data} />
      {data.permissions.includes("issue.create") && <CreateIssueDialog workspace={data.workspace.slug} projects={data.projects} />}
      {data.permissions.includes("project.create") && <CreateProjectDialog workspace={data.workspace.slug} />}
      {data.permissions.includes("members.invite") && <InviteDialog slug={data.workspace.slug} roles={roles} />}
      {data.permissions.includes("teams.manage") && <TeamDialog slug={data.workspace.slug} />}
    </div>
  );
}
