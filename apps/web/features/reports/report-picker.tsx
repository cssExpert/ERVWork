"use client";

import { usePathname, useRouter } from "next/navigation";
import { Picker } from "@/components/picker";
import { REPORTS, SPANS } from "./reports";

const options = (choices: Record<string, string>) => Object.entries(choices).map(([value, label]) => ({ value, label }));

export function ReportPicker({ report, weeks }: { report: string; weeks: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(window.location.search);
    next.set(key, value);
    router.replace(`${pathname}?${next}`, { scroll: false });
  };
  return (
    <>
      <Picker label="Report" value={report} options={options(REPORTS)} onChange={(value) => set("report", value)} />
      {report !== "overview" && <Picker label="Period" value={weeks} options={options(SPANS)} onChange={(value) => set("weeks", value)} />}
    </>
  );
}
