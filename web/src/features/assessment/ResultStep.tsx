import type { ReactNode } from "react";
import type { Node } from "../../api/contracts";
import type { ScreenProps } from "./screen-contract";
import { ExerciseList } from "./ExerciseList";
import { isRawEnglishDiagnosisText, isShoulderNode, mixedDiagnosisParts, type ShoulderLocale } from "./shoulder-copy";
export function canGeneratePlan(node: Extract<Node, { type: "diagnosis" }>): boolean {
  return !node.handoff && /^(?:E)?4\d{3}(?:_[a-z_]+)?$/.test(node.id) && /^conservative/i.test(node.clinicalName ?? "");
}
export function diagnosisTitle(node: Extract<Node, { type: "diagnosis" }>, locale: ShoulderLocale = "en"): string {
  if (node.id === "4870_posterior" && locale === "en") return "Posterior Shoulder Instability";
  if (isShoulderNode(node.id) && node.patientTitle) return node.patientTitle;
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
  locale = "en",
}: Omit<ScreenProps, "node"> & {
  node: Extract<Node, { type: "diagnosis" }>;
  actions: (action: ReactNode) => ReactNode;
  locale?: ShoulderLocale;
}) {
  const englishDirection = locale === "ur";
  const mixedPrimary = mixedDiagnosisParts(node.id, locale, node.primaryDiagnosis);
  return (
    <>
      {canGeneratePlan(node) ? <p className="body" lang={englishDirection ? "en" : undefined} dir={englishDirection ? "ltr" : undefined}>Your diagnosis is complete. Click the button below to generate a weekly plan.</p> : <p className="body" lang={englishDirection && isRawEnglishDiagnosisText(node.id, "primaryDiagnosis") ? "en" : undefined} dir={englishDirection && isRawEnglishDiagnosisText(node.id, "primaryDiagnosis") ? "ltr" : undefined}>{mixedPrimary ? <><span lang="ur" dir="rtl">{mixedPrimary.before}</span><span lang="en" dir="ltr">{mixedPrimary.raw}</span>{mixedPrimary.after && <span lang="ur" dir="rtl">{mixedPrimary.after}</span>}</> : node.primaryDiagnosis}</p>}
      {!canGeneratePlan(node) && node.nextSteps?.map((item, index) => (
        <p key={`${index}-${item}`} className="body" lang={englishDirection && isRawEnglishDiagnosisText(node.id, "nextStep", item) ? "en" : undefined} dir={englishDirection && isRawEnglishDiagnosisText(node.id, "nextStep", item) ? "ltr" : undefined}>
          ✓ {item}
        </p>
      ))}
      {canGeneratePlan(node) && (
        <div className="section" lang={englishDirection ? "en" : undefined} dir={englishDirection ? "ltr" : undefined}>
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
