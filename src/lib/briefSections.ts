import type { ChatMessage } from "@/lib/types";

export type BriefSection = "scope_of_work" | "pages_and_features" | "acceptance_criteria" | "assumptions" | "open_questions";

export const BRIEF_SECTIONS: { key: BriefSection; label: string }[] = [
  { key: "scope_of_work", label: "Scope of work" },
  { key: "pages_and_features", label: "Pages & features" },
  { key: "acceptance_criteria", label: "Acceptance criteria" },
  { key: "assumptions", label: "Assumptions" },
  { key: "open_questions", label: "Open questions" },
];

/** A chat message as shown on screen: persisted messages plus local streaming / error / stopped states. */
export interface UiMessage extends ChatMessage {
  status?: "streaming" | "error" | "stopped";
  retryText?: string;
}
