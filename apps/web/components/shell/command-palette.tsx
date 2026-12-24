"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@ervwork/ui/components/command";
import type { IssueType } from "@ervwork/validation";
import { ProjectTile, TypeMark } from "@/features/issues/marks";
import { useUi } from "@/stores/ui";
import { visibleNavigation } from "./navigation";
import type { ShellData } from "./types";

interface Results { issues: { id: string; ref: string; title: string; type: IssueType }[]; projects: { key: string; name: string }[]; people: { id: string; name: string; email: string }[]; teams: { id: string; name: string }[] }

export function CommandPalette({ data }: { data: ShellData }) {
  const router = useRouter();
  const { palette, setPalette, openDialog } = useUi();
  const [text, setText] = useState("");
  const q = useDeferredValue(text.trim());
  const base = `/${data.workspace.slug}`;
  const canCreate = data.projects.length > 0 && data.permissions.includes("issue.create");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName));
      const busy = document.querySelector('[role="dialog"], [role="menu"], [role="alertdialog"]');
      if (event.key === "c" && canCreate && !typing && !busy && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        return openDialog("issue");
      }
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setPalette(!useUi.getState().palette);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPalette, openDialog, canCreate]);

  const { data: found, isError, isFetching } = useQuery({
    queryKey: ["search", data.workspace.slug, q],
    enabled: palette && q.length > 1,
    queryFn: async ({ signal }): Promise<Results> => {
      const response = await fetch(`/api/internal/search?${new URLSearchParams({ workspace: data.workspace.slug, q })}`, { signal });
      if (!response.ok) throw new Error("Search failed");
      return response.json();
    },
  });

  const matches = (label: string) => label.toLowerCase().includes(text.trim().toLowerCase());
  const close = () => { setPalette(false); setText(""); };
  const go = (path: string) => { close(); router.push(path); };
  const pages = visibleNavigation(data.permissions).filter((i) => matches(i.label));
  const tasks = [
    ...(data.projects.length > 0 ? [{ label: "Create an issue", dialog: "issue" as const, needs: "issue.create" as const }] : []),
    { label: "Create a project", dialog: "project" as const, needs: "project.create" as const },
    { label: "Invite someone", dialog: "invite" as const, needs: "members.invite" as const },
    { label: "Create a team", dialog: "team" as const, needs: "teams.manage" as const },
  ].filter((t) => data.permissions.includes(t.needs) && matches(t.label));

  return (
    <CommandDialog open={palette} onOpenChange={(open) => (open ? setPalette(true) : close())} title="Search and commands" description="Find people, teams and pages" shouldFilter={false}>
      <CommandInput value={text} onValueChange={setText} placeholder="Find an issue, project, person or page" />
      <CommandList>
        <CommandEmpty>{isError ? "Search is unavailable. Try again." : isFetching ? "Searching" : "Nothing matches that."}</CommandEmpty>
        {tasks.length > 0 && <CommandGroup heading="Do">{tasks.map((t) => <CommandItem key={t.dialog} value={t.dialog} onSelect={() => { setText(""); openDialog(t.dialog); }}>{t.label}</CommandItem>)}</CommandGroup>}
        {pages.length > 0 && <CommandGroup heading="Go to">{pages.map((p) => <CommandItem key={p.path} value={p.path} onSelect={() => go(`${base}/${p.path}`)}>{p.label}</CommandItem>)}</CommandGroup>}
        {found && found.issues.length > 0 && <CommandGroup heading="Issues">{found.issues.map((i) => <CommandItem key={i.id} value={i.id} onSelect={() => go(`${base}/issues/${i.ref}`)}><TypeMark type={i.type} /><span className="text-muted-foreground">{i.ref}</span><span className="truncate">{i.title}</span></CommandItem>)}</CommandGroup>}
        {found && found.projects.length > 0 && <CommandGroup heading="Projects">{found.projects.map((p) => <CommandItem key={p.key} value={`project-${p.key}`} onSelect={() => go(`${base}/projects/${p.key}/board`)}><ProjectTile projectKey={p.key} />{p.name}</CommandItem>)}</CommandGroup>}
        {found && found.teams.length > 0 && <CommandGroup heading="Teams">{found.teams.map((t) => <CommandItem key={t.id} value={t.id} onSelect={() => go(`${base}/teams/${t.id}`)}>{t.name}</CommandItem>)}</CommandGroup>}
        {found && found.people.length > 0 && (
          <CommandGroup heading="People">
            {found.people.map((p) => <CommandItem key={p.id} value={p.id} onSelect={() => go(`${base}/settings/members?q=${encodeURIComponent(p.email)}`)}>{p.name}<span className="ml-auto truncate text-muted-foreground">{p.email}</span></CommandItem>)}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
