import type { ReactNode } from "react";
import type { Node } from "../../api/contracts";
import type { ScreenProps } from "./screen-contract";
import { ExerciseList } from "./ExerciseList";
export function canGeneratePlan(node: Extract<Node, { type: "diagnosis" }>): boolean {
  return !node.handoff && /^(?:E)?4\d{3}(?:_[a-z_]+)?$/.test(node.id) && /^conservative/i.test(node.clinicalName ?? "");
}
export function diagnosisTitle(node: Extract<Node, { type: "diagnosis" }>): string {
  if (node.id === "4870_posterior") return "Posterior Shoulder Instability";
  return canGeneratePlan(node) ? node.clinicalName!.replace(/^conservative.*? - /i, "").replace(/ \(.*\)$/, "") : node.patientTitle || node.title;
}
export function ResultStep({
  node,
  plan,
  error,
  loadPlan,
  playCrossoverVideo,
  saveExercises,
  savingExercises,
  submit,
  button,
  actions,
}: Omit<ScreenProps, "node"> & {
  node: Extract<Node, { type: "diagnosis" }>;
  actions: (action: ReactNode) => ReactNode;
}) {
  return (
    <>
      {canGeneratePlan(node) ? <p className="body">Your diagnosis is complete. Click the button below to generate a weekly plan.</p> : <p className="body">{node.primaryDiagnosis}</p>}
      {!canGeneratePlan(node) && node.nextSteps?.map((item) => (
        <p key={item} className="body">
          ✓ {item}
        </p>
      ))}
      {canGeneratePlan(node) && (
        <div className="section">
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
                <ExerciseList exercises={plan.exercises} onPlay={playCrossoverVideo} />
              )}
              {(plan.precautions.length > 0 || plan.instructions.length > 0) && (
                <section className="precautions-box" aria-labelledby="precautions-heading">
                  <h3 id="precautions-heading">Precautions</h3>
                  <ul>{[...plan.precautions, ...plan.instructions].map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>
                </section>
              )}
            </>
          )}
        </div>
      )}
      {node.handoff ? actions(button("Continue", () => submit({}), false, false, "button", true)) : (
        <div className="diagnosis-action">
          {canGeneratePlan(node) && !plan
            ? button(error ? "Retry recommendations" : "Generate rehabilitation plan", loadPlan, false, false, "button", true)
            : plan?.exercises.length && saveExercises
              ? button("Save exercises", saveExercises, false, savingExercises, "button", true)
              : null}
        </div>
      )}
    </>
  );
}
