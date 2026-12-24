import type { ReactNode } from "react";
import type { IssueType } from "@ervwork/validation";
import { Wordmark } from "@/components/brand";
import { LabelChip, Person, PriorityMark, StageMark, TypeMark, type Stage } from "@/features/issues/marks";

type Sample = [IssueType, string, string, string, number, string];
/** An illustration of the product, hidden from assistive technology. */
const LANES: { name: string; stage: Stage; cards: Sample[] }[] = [
  { name: "To do", stage: { category: "TODO" }, cards: [["story", "WEB-31", "Show delivery slots before payment", "Ada Lind", 2, "delivery"], ["task", "WEB-34", "Write the refund guide", "Tom Reyes", 3, "docs"]] },
  { name: "In progress", stage: { category: "IN_PROGRESS", position: 1 }, cards: [["bug", "WEB-28", "Discount code is lost on edit", "Iris Okoro", 1, "checkout"], ["story", "WEB-19", "Pay without an account", "Ada Lind", 1, "payments"], ["task", "WEB-22", "Replace the tax table", "Max Hahn", 3, "tax"]] },
  { name: "Done", stage: { category: "DONE" }, cards: [["improvement", "WEB-12", "Clearer declined-card message", "Tom Reyes", 2, "payments"]] },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(30rem,1fr)_1.25fr]">
      <main className="flex flex-col px-6 py-7 sm:px-10">
        <Wordmark />
        <div className="auth-form m-auto w-full max-w-[25rem] py-14">{children}</div>
      </main>
      <div aria-hidden="true" className="relative hidden overflow-hidden border-l bg-chrome dark:bg-lane lg:block">
        <div className="absolute top-1/2 left-16 -translate-y-1/2 flex w-max items-start gap-3 rounded-tl-xl rounded-bl-xl border bg-background p-4 shadow-xl">
          {LANES.map((lane) => (
            <div key={lane.name} className="w-64 rounded-xl bg-lane p-2">
              <p className="flex h-9 items-center gap-2 px-1.5 font-semibold"><StageMark {...lane.stage} />{lane.name}</p>
              <div className="space-y-2">
                {lane.cards.map(([type, ref, title, person, priority, label]) => (
                  <div key={ref} className="rounded-lg border bg-card p-3">
                    <p className="flex items-center gap-2 text-xs text-muted-foreground"><TypeMark type={type} />{ref}</p>
                    <p className="mt-2 leading-5 font-medium">{title}</p>
                    <p className="mt-3 flex items-center gap-1.5"><Person name={person} size="sm" /><span className="chip px-1"><PriorityMark priority={priority} /></span><LabelChip label={label} /></p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
