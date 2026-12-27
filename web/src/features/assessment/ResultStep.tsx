import { isNeckNode } from "./neck-copy";
import type { ReactNode } from "react";
import type { Node } from "../../api/contracts";
import type { ScreenProps } from "./screen-contract";
import { ExerciseList } from "./ExerciseList";
import {
  isRawEnglishDiagnosisText,
  isShoulderNode,
  mixedDiagnosisParts,
  type ShoulderLocale,
} from "./shoulder-copy";

const wristPlanIds = new Set([
  "W4820",
  "W4850",
  "W4851",
  "W4852",
  "W4853",
  "W4854",
  "W4855",
]);

export function canGeneratePlan(node: Extract<Node, { type: "diagnosis" }>): boolean {
  if (node.handoff) return false;
  return (
    wristPlanIds.has(node.id) ||
    (/^(?:E)?4\d{3}(?:_[a-z_]+)?$/.test(node.id) &&
      /^conservative/i.test(node.clinicalName ?? ""))
  );
}

export function diagnosisTitle(
  node: Extract<Node, { type: "diagnosis" }>,
  locale: ShoulderLocale = "en",
): string {
  if (node.id === "4870_posterior" && locale === "en") {
    return "Posterior Shoulder Instability";
  }
  if ((isShoulderNode(node.id) || (locale === "ur" && isNeckNode(node.id))) && node.patientTitle) return node.patientTitle;
  if (
    node.id === "E4810" ||
    node.id === "E4820" ||
    wristPlanIds.has(node.id)
  ) {
    return node.patientTitle || node.title;
  }
  return canGeneratePlan(node)
    ? node.clinicalName!.replace(/^conservative.*? - /i, "").replace(/ \(.*\)$/, "")
    : node.patientTitle || node.title;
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
  const offersPlan = canGeneratePlan(node);
  const showGuidance =
    !offersPlan ||
    node.id === "E4810" ||
    node.id === "E4820" ||
    wristPlanIds.has(node.id);
  const englishDirection = locale === "ur";
  const mixedPrimary = mixedDiagnosisParts(node.id, locale, node.primaryDiagnosis);
  const rawEnglishPrimary =
    englishDirection &&
    isRawEnglishDiagnosisText(node.id, "primaryDiagnosis") && !/[\u0600-\u06ff]/u.test(node.primaryDiagnosis);

  return (
    <>
      {showGuidance ? (
        <p
          className="body"
          lang={rawEnglishPrimary ? "en" : undefined}
          dir={rawEnglishPrimary ? "ltr" : undefined}
        >
          {mixedPrimary ? (
            <>
              <span lang="ur" dir="rtl">{mixedPrimary.before}</span>
              <span lang="en" dir="ltr">{mixedPrimary.raw}</span>
              {mixedPrimary.after && (
                <span lang="ur" dir="rtl">{mixedPrimary.after}</span>
              )}
            </>
          ) : (
            node.primaryDiagnosis
          )}
        </p>
      ) : (
        <p
          className="body"
          lang={englishDirection ? "ur" : undefined}
          dir={englishDirection ? "rtl" : undefined}
        >
          {englishDirection ? "آپ کی جانچ مکمل ہے۔ ہفتہ وار منصوبہ بنانے کے لیے نیچے بٹن دبائیں۔" : "Your diagnosis is complete. Click the button below to generate a weekly plan."}
        </p>
      )}
      {showGuidance && node.nextSteps?.map((item, index) => {
        const rawEnglishNextStep =
          englishDirection && isRawEnglishDiagnosisText(node.id, "nextStep", item) && !/[\u0600-\u06ff]/u.test(item);
        return (
          <p
            key={`${index}-${item}`}
            className="body"
            lang={rawEnglishNextStep ? "en" : undefined}
            dir={rawEnglishNextStep ? "ltr" : undefined}
          >
            ✓ {item}
          </p>
        );
      })}
      {offersPlan && (
        <div
          className="section"
          lang={englishDirection ? "en" : undefined}
          dir={englishDirection ? "ltr" : undefined}
        >
          {plan && (
            <>
              <h2 className="exercise-recommendations-heading">
                Exercise recommendations
              </h2>
              {plan.exercises.length === 0 ? (
                <p className="body">There is not enough evidence to recommend exercises at this time.</p>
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
          {offersPlan && !plan
            ? button(error ? "Retry recommendations" : "Generate rehabilitation plan", loadPlan, false, false, "button", true)
            : plan?.exercises.length && saveExercises
              ? button("Save exercises", saveExercises, false, savingExercises, "button", true)
              : null}
        </div>
      )}
    </>
  );
}
