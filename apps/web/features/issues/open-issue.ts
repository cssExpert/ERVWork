"use client";

import { useSearchParams } from "next/navigation";

/** The open issue lives in the address bar, so a drawer can be shared, reloaded and closed with Back. */
export function useOpenIssue() {
  const params = useSearchParams();
  const set = (ref: string | null, mode: "push" | "replace") => {
    const next = new URLSearchParams(window.location.search);
    if (ref) next.set("issue", ref);
    else next.delete("issue");
    const url = `${window.location.pathname}${next.size ? `?${next}` : ""}`;
    window.history[mode === "push" ? "pushState" : "replaceState"](null, "", url);
  };
  return { current: params.get("issue"), open: (ref: string) => set(ref, "push"), close: () => set(null, "replace") };
}
