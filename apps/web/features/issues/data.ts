"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { BoardColumn, IssueDetail } from "@ervwork/core";
import type { Result } from "@/lib/action";

async function read<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/internal/${path}?${new URLSearchParams(params)}`, { signal });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error?.message ?? "The server could not be reached");
  return body;
}

export type Board = { columns: BoardColumn[] };
export type Filters = Record<string, string>;
export const boardKey = (workspace: string, project: string, filters: Filters) => ["board", workspace, project, filters] as const;

export const useBoard = (workspace: string, project: string, filters: Filters, options: { initialData?: Board; paused: boolean }) =>
  useQuery({
    queryKey: boardKey(workspace, project, filters),
    queryFn: ({ signal }) => read<Board>("board", { ...filters, workspace, project }, signal),
    initialData: options.initialData,
    enabled: !options.paused,
    refetchInterval: 15_000, // other people's changes; replaced by live events in Phase 5
    placeholderData: (previous) => previous,
  });

export const useIssue = (workspace: string, ref: string, initialData?: IssueDetail) =>
  useQuery({ queryKey: ["issue", workspace, ref], queryFn: ({ signal }) => read<IssueDetail>("issue", { workspace, ref }, signal), initialData, retry: false });

export const useAssignees = (workspace: string, project: string | undefined) =>
  useQuery({ queryKey: ["assignees", workspace, project], enabled: Boolean(project), staleTime: 60_000, queryFn: ({ signal }) => read<{ id: string; name: string }[]>("assignees", { workspace, project: project! }, signal) });

/** Brings every view of the work up to date after a change. */
export function useRefreshWork() {
  const client = useQueryClient();
  const router = useRouter();
  return () => {
    void client.invalidateQueries({ queryKey: ["board"] });
    void client.invalidateQueries({ queryKey: ["issue"] });
    router.refresh();
  };
}

const OFFLINE = { ok: false as const, message: "The server could not be reached. Try again." };

/** Shows a change to an issue at once and puts it back if the server refuses. */
export function useIssueChange(workspace: string, ref: string) {
  const client = useQueryClient();
  const refresh = useRefreshWork();
  const key = ["issue", workspace, ref];
  return useMutation({
    mutationFn: async ({ save }: { save: () => Promise<Result>; show?: Partial<IssueDetail> }) => {
      const result = await save().catch(() => OFFLINE);
      if (!result.ok) throw new Error(result.message);
    },
    onMutate: async ({ show }) => {
      if (!show) return {};
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<IssueDetail>(key);
      if (previous) client.setQueryData(key, { ...previous, ...show });
      return { previous };
    },
    onError: (error, _, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
      toast.error(error.message);
    },
    onSettled: refresh,
  });
}
