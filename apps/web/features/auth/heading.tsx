import type { ReactNode } from "react";

export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-balance">{title}</h1>
      {children && <p className="mt-2 text-[15px] text-muted-foreground">{children}</p>}
    </div>
  );
}

/** A line with words in the middle, between two ways to continue. */
export function Divider({ children }: { children: ReactNode }) {
  return <p className="flex items-center gap-4 text-[13px] text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">{children}</p>;
}

export const authLink = "text-link underline decoration-link/40 underline-offset-4 hover:decoration-link";
