"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@ervwork/ui/components/button";
import { TextField } from "@/components/fields";
import { addTeamMemberAction } from "./actions";

interface Person { id: string; name: string; email: string }

export function AddTeamMember({ slug, teamId, present }: { slug: string; teamId: string; present: string[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const q = useDeferredValue(text.trim());
  const [pending, start] = useTransition();
  const { data, isError } = useQuery({
    queryKey: ["search", slug, q],
    enabled: q.length > 1,
    queryFn: async ({ signal }): Promise<{ people: Person[] }> => {
      const response = await fetch(`/api/internal/search?${new URLSearchParams({ workspace: slug, q })}`, { signal });
      if (!response.ok) throw new Error("Search failed");
      return response.json();
    },
  });
  const people = data?.people.filter((p) => !present.includes(p.id));
  const add = (person: Person) => start(async () => {
    const result = await addTeamMemberAction(slug, { teamId, memberId: person.id }).catch(() => ({ ok: false as const, message: "The server could not be reached. Try again." }));
    if (!result.ok) return void toast.error(result.message);
    setText("");
    toast.success(`${person.name} added`);
    router.refresh();
  });
  return (
    <div className="max-w-md space-y-2">
      <TextField label="Add someone" placeholder="Name or email" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
      <div aria-live="polite">
        {isError && <p className="text-destructive">Search is unavailable. Try again.</p>}
        {q.length > 1 && people?.length === 0 && <p className="text-muted-foreground">No one else matches. They must be a member of the workspace first.</p>}
      </div>
      {q.length > 1 && people && people.length > 0 && (
        <ul className="divide-y border-y">
          {people.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
              <span className="min-w-0 truncate">{p.name} <span className="text-muted-foreground">{p.email}</span></span>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => add(p)} aria-label={`Add ${p.name}`}>Add</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
