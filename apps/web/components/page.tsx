import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@ervwork/ui/lib/utils";

/** A readable column for settings, lists and forms. Boards and tables fill the surface instead. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-5xl px-4 pt-6 pb-16 sm:px-8 sm:pt-8", className)}>{children}</div>;
}

export function PageHeader({ title, section, sectionHref, description, actions }: { title: string; section?: string; sectionHref?: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {section && sectionHref && (
          <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1 text-[13px] text-muted-foreground"><Link href={sectionHref} className="hover:text-foreground hover:underline">{section}</Link><ChevronRight aria-hidden="true" className="size-3.5" /></nav>
        )}
        <h1 className="text-2xl leading-8 font-semibold tracking-tight text-balance break-words">{title}</h1>
        {description && <p className="mt-1 max-w-prose text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, note, children, className }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn("mt-8", className)}>
      <div className="mb-2.5 flex items-baseline justify-between gap-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {note && <span className="text-[13px] text-muted-foreground">{note}</span>}
      </div>
      {children}
    </section>
  );
}

/** Rows next to each other join into one list. `margin` is a label or date beside the content. */
export function Row({ margin, children, className }: { margin?: ReactNode; children: ReactNode; className?: string }) {
  if (margin === undefined) return <div className="row"><div className={cn("min-w-0", className)}>{children}</div></div>;
  return <div className="row row-split"><div className="row-label">{margin}</div><div className={cn("min-w-0", className)}>{children}</div></div>;
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <Row className="space-y-3 text-muted-foreground"><p className="max-w-prose">{children}</p>{action}</Row>;
}
