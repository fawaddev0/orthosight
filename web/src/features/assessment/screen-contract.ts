import type { ReactNode } from "react";
import type { DecisionRequest, Node, Plan } from "../../api/contracts";
import type { Draft } from "../../storage/repository";
export type Button = (
  label: string,
  onClick: () => void,
  selected?: boolean,
  disabled?: boolean,
  role?: "button" | "radio" | "checkbox",
  primary?: boolean,
  back?: boolean,
  option?: boolean,
) => ReactNode;
export type ScreenProps = {
  node: Node;
  draft: Draft;
  plan: Plan | null;
  busy: boolean;
  error: string | null;
  hasHistory: boolean;
  setDraft: (draft: Draft) => void;
  submit: (payload: DecisionRequest) => void;
  restart: () => void;
  back: () => void;
  loadPlan: () => void;
  playCrossoverVideo?: () => void;
  saveExercises?: () => void;
  savingExercises?: boolean;
  exerciseSaveError?: string | null;
  button: Button;
};
