import { isNeckNode } from "./neck-copy";
import { upperBackPhysioSignOff } from "./upper-back-copy";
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

// Condition results can also appear before the treatment layer or without a plan.
const conditionIds = new Set([
  "3910", "3930", "3940", "3955", "3960", "3961", "3962", "3980", "3982", "3984", "3990",
  "E300", "E312", "E315", "E3910", "E3970", "E4830", "E502", "E503",
  "W4830",
]);

const conciseEnglishTitles: Record<string, string> = {
  "4820": "Shoulder Tendon Strain",
  "4835": "Shoulder Muscle Tension",
  "4860": "Possible Shoulder Labral Irritation",
  "4910": "Possible Shoulder Tendon Tear: Get an In-Person Check",
  "4920": "Get an In-Person Check",
  "3950": "Get an In-Person Check",
  "3955": "Get an In-Person Check",
  "3910": "Possible Frozen Shoulder",
  "3960": "Possible Shoulder Joint Osteoarthritis",
  "3961": "Possible Shoulder Joint Osteoarthritis",
  "3982": "Possible Posterior Shoulder Instability",
  "3984": "Possible Anterior Shoulder Instability",
  "3990": "Possible Shoulder Osteoarthritis",
  E320: "Get an In-Person Check",
  E3940: "Get an In-Person Check",
  E3990: "Get an In-Person Check",
  E501: "Get an In-Person Check",
  E4920: "Get an In-Person Check",
  E998: "Get an In-Person Check",
  W300: "Get an In-Person Check",
  W315: "Get an In-Person Check",
  W320: "Get an In-Person Check",
  W330: "Get an In-Person Check",
  W3890: "Get an In-Person Check",
  W4857: "Get an In-Person Check",
  W4920: "Get an In-Person Check",
  W4930: "Get an In-Person Check",
  W998: "Get an In-Person Check",
  N350: "Get an In-Person Check",
  UB160: "Get an In-Person Check",
  UB450: "Get an In-Person Check",
};

const conciseUrduTitles: Record<string, string> = {
  "3910": "فروزن شولڈر ہو سکتا ہے",
  "3960": "کندھے کے جوڑ میں گھساؤ ہو سکتا ہے",
  "3961": "کندھے کے جوڑ میں گھساؤ ہو سکتا ہے",
  "3982": "کندھے کے پچھلے حصے میں عدم استحکام ہو سکتا ہے",
  "3984": "کندھے کے اگلے حصے میں عدم استحکام ہو سکتا ہے",
  "3990": "کندھے کے جوڑ میں گھساؤ ہو سکتا ہے",
};

export function conciseResultTitle(node: Node, locale: ShoulderLocale): string | undefined {
  if (node.type !== "diagnosis" && node.type !== "info") return undefined;
  const english = conciseEnglishTitles[node.id];
  if (locale === "en" || !english) return english;
  if (conciseUrduTitles[node.id]) return conciseUrduTitles[node.id];
  return english === "Get an In-Person Check" ? "بالمشافہ معائنہ کروائیں" : undefined;
}

export function canGeneratePlan(node: Extract<Node, { type: "diagnosis" }>): boolean {
  if (node.handoff) return false;
  return (
    wristPlanIds.has(node.id) ||
    (/^(?:E)?4\d{3}(?:_[a-z_]+)?$/.test(node.id) &&
      /^conservative/i.test(node.clinicalName ?? ""))
  );
}

export function isConditionResult(node: Extract<Node, { type: "diagnosis" }>): boolean {
  return conditionIds.has(node.id) || canGeneratePlan(node);
}

export function diagnosisTitle(
  node: Extract<Node, { type: "diagnosis" }>,
  locale: ShoulderLocale = "en",
): string {
  const conciseTitle = conciseResultTitle(node, locale);
  if (conciseTitle) return conciseTitle;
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
  const offersPrecautions = node.id.startsWith("UB4") && !node.handoff && Boolean(node.contextUpdates?.conditionKey);
  const precautionsLabel = locale === "ur"
    ? (error ? "احتیاطیں دوبارہ لوڈ کریں" : "احتیاطیں دیکھیں")
    : (error ? "Retry precautions" : "View precautions");
  const recommendationLabel = error ? "Retry recommendations" : "Generate rehabilitation plan";
  const showGuidance = !isConditionResult(node);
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
      ) : null}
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
      {(offersPlan || offersPrecautions) && (
        <div
          className="section"
          lang={englishDirection ? "en" : undefined}
          dir={englishDirection ? "ltr" : undefined}
        >
          {plan && (
            <>
              {!offersPrecautions && (
                <>
                  <h2 className="exercise-recommendations-heading">Exercise recommendations</h2>
                  {plan.exercises.length === 0 ? (
                    <p className="body">There is not enough evidence to recommend exercises at this time.</p>
                  ) : (
                    <ExerciseList exercises={plan.exercises} onPlay={playCrossoverVideo} />
                  )}
                </>
              )}
              {(plan.precautions.length > 0 || plan.instructions.length > 0) && (
                <section className="precautions-box" aria-labelledby="precautions-heading">
                  <h3 id="precautions-heading" lang={offersPrecautions ? locale : undefined} dir={offersPrecautions && englishDirection ? "rtl" : undefined}>
                    {offersPrecautions && englishDirection ? "احتیاطیں" : "Precautions"}
                  </h3>
                  <ul>{[...plan.precautions, ...plan.instructions].map((item, index) => {
                    const localizedSignOff = offersPrecautions && englishDirection && item === upperBackPhysioSignOff.en;
                    return (
                      <li key={`${item}-${index}`} lang={localizedSignOff ? "ur" : undefined} dir={localizedSignOff ? "rtl" : undefined}>
                        {localizedSignOff ? upperBackPhysioSignOff.ur : item}
                      </li>
                    );
                  })}</ul>
                </section>
              )}
            </>
          )}
        </div>
      )}
      {node.handoff ? actions(button("Continue", () => submit({}), false, false, "button", true)) : (
        <div className="diagnosis-action">
          {(offersPlan || offersPrecautions) && !plan
            ? button(offersPrecautions ? precautionsLabel : recommendationLabel, loadPlan, false, false, "button", true)
            : !offersPrecautions && plan?.exercises.length && saveExercises
              ? button("Save exercises", saveExercises, false, savingExercises, "button", true)
              : null}
        </div>
      )}
    </>
  );
}
