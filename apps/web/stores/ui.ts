import { create } from "zustand";
import type { IssueType } from "@ervwork/validation";

type Dialog = "invite" | "team" | "issue" | "project";
/** Where a new issue should start. */
export interface IssueDefaults { projectId?: string; statusId?: string; parentId?: string; type?: IssueType }
interface UiState {
  palette: boolean;
  dialog: Dialog | null;
  issueDefaults: IssueDefaults;
  setPalette: (open: boolean) => void;
  openDialog: (dialog: Dialog, issueDefaults?: IssueDefaults) => void;
  closeDialog: () => void;
}

/** Shared by the sidebar, command palette and pages, which can all start the same task. */
export const useUi = create<UiState>((set) => ({
  palette: false,
  dialog: null,
  issueDefaults: {},
  setPalette: (palette) => set({ palette }),
  openDialog: (dialog, issueDefaults = {}) => set({ dialog, issueDefaults, palette: false }),
  closeDialog: () => set({ dialog: null }),
}));
