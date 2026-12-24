import { ISSUE_TYPES, PRIORITIES, type IssueType } from "@ervwork/validation";
import type { Option } from "@/components/picker";
import { Nobody, Person, PriorityMark, StageMark, TypeMark, type Category } from "./marks";

export const priorityOptions: Option[] = Object.entries(PRIORITIES).map(([value, label]) => ({ value, label, icon: <PriorityMark priority={Number(value)} /> }));
export const typeOptions = (allowed: (type: IssueType) => boolean = () => true): Option[] =>
  (Object.keys(ISSUE_TYPES) as IssueType[]).filter(allowed).map((value) => ({ value, label: ISSUE_TYPES[value].label, icon: <TypeMark type={value} /> }));
export const statusOptions = (statuses: { id: string; name: string; category: Category; position: number }[]): Option[] => statuses.map((s) => ({ value: s.id, label: s.name, icon: <StageMark {...s} /> }));
export const personOptions = (people: { id: string; name: string }[]): Option[] => people.map((p) => ({ value: p.id, label: p.name, icon: <Person name={p.name} size="sm" /> }));
export const nobody = (value: string): Option => ({ value, label: "Unassigned", icon: <Nobody /> });
