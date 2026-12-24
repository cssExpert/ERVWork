"use client";

import { Plus } from "lucide-react";
import { Button } from "@ervwork/ui/components/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@ervwork/ui/components/dropdown-menu";
import { useUi } from "@/stores/ui";

export function QuickCreate({ permissions, hasProjects }: { permissions: string[]; hasProjects: boolean }) {
  const openDialog = useUi((s) => s.openDialog);
  const invite = permissions.includes("members.invite");
  const team = permissions.includes("teams.manage");
  const project = permissions.includes("project.create");
  const issue = hasProjects && permissions.includes("issue.create");
  if (!invite && !team && !project && !issue) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Create new"><Plus aria-hidden="true" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {issue && <DropdownMenuItem onSelect={() => openDialog("issue")}>Issue <kbd className="ml-auto font-sans text-xs text-muted-foreground">C</kbd></DropdownMenuItem>}
        {project && <DropdownMenuItem onSelect={() => openDialog("project")}>Project</DropdownMenuItem>}
        {team && <DropdownMenuItem onSelect={() => openDialog("team")}>Team</DropdownMenuItem>}
        {invite && <DropdownMenuItem onSelect={() => openDialog("invite")}>Invitation</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
