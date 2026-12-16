import type { ReactNode } from "react";
import type { Node } from "../../api/contracts";
import type { ScreenProps } from "./screen-contract";
import { ExerciseList } from "./ExerciseList";
export function ResultStep({
  node,
  plan,
  error,
  loadPlan,
  playCrossoverVideo,
  saveExercises,
  savingExercises,
  submit,
  restart,
  button,
  actions,
}: Omit<ScreenProps, "node"> & {
  node: Extract<Node, { type: "diagnosis" }>;
  actions: (action: ReactNode) => ReactNode;
}) {
  return (
    <>
      <p className="body">{node.primaryDiagnosis}</p>
      {!["4820", "4860"].includes(node.id) && node.nextSteps?.map((item) => (
        <p key={item} className="body">
          ✓ {item}
        </p>
      ))}
      {!node.handoff && (
        <div className="section">
          {!plan && !error &&
            button(
              "Find exercise recommendations",
              loadPlan,
              false,
              false,
              "button",
              true,
            )}
          {plan && (
            <>
              <h2 className="exercise-recommendations-heading">
                Exercise recommendations
              </h2>
              {plan.exercises.length === 0 ? (
                <p className="body">
                  {node.clinicalName && !node.clinicalName.toLowerCase().startsWith("conservative")
                    ? "Follow the assessment's recommended next steps before starting exercises."
                    : "There is not enough evidence to recommend exercises at this time."}
                </p>
              ) : (
                <><ExerciseList exercises={plan.exercises} onPlay={playCrossoverVideo} />{plan.precautions.map((item) => <p key={item}>{item}</p>)}{plan.instructions.map((item) => <p key={item}>{item}</p>)}</>
              )}
            </>
          )}
        </div>
      )}
      {!node.handoff && !!plan?.exercises.length && saveExercises && button("Save exercises", saveExercises, false, savingExercises, "button", true)}
      {actions(
        node.handoff
          ? button(
              "Continue Assessment",
              () => submit({}),
              false,
              false,
              "button",
              true,
            )
          : button("Start Over", restart),
      )}
    </>
  );
}
