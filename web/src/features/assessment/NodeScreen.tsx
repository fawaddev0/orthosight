import type { ReactNode } from "react";
import type { Node } from "../../api/contracts";
import type { ScreenProps } from "./screen-contract";
export type { Button } from "./screen-contract";
import { PatientProfileStep } from "./PatientProfileStep";
import { QuestionnaireStep } from "./QuestionnaireStep";
import { ResultStep, conciseResultTitle, diagnosisTitle } from "./ResultStep";
import { RegionPicker } from "./body-map/RegionPicker";
import { Movement } from "./Movement";
import { formatMovementInstructions } from "./movement-instructions";
import { ShoulderPicker } from "./ShoulderPicker";
import { mixedPatientTextParts, shoulderUiText, type ShoulderLocale } from "./shoulder-copy";
import { shoulderMovementAlt } from "./shoulder-locale";
function textLocale(text: string): "en" | "ur" {
  return /[\u0600-\u06ff]/u.test(text) ? "ur" : "en";
}
function title(node: Node, locale: ShoulderLocale): string {
  const conciseTitle = conciseResultTitle(node, locale);
  if (conciseTitle) return conciseTitle;
  if (node.type === "question" || node.type === "self_test") return node.questionText;
  if ((node.type === "router" || node.type === "context_eval") && node.questionText) return node.questionText;
  if (node.type === "questionnaire_eval") return isFabq(node) ? "How do you feel about movement?" : "How is your shoulder affecting daily life?";
  if (node.type === "diagnosis" && !node.handoff) return diagnosisTitle(node, locale);
  return ("patientTitle" in node && node.patientTitle ? node.patientTitle : node.title).replace(/^(?:Elbow |Wrist )?Safety Check \d+ of \d+:\s*/i, "");
}
function isFabq(
  node: Extract<
    Node,
    {
      type: "questionnaire_eval";
    }
  >,
): boolean {
  return (
    node.questionnaireId?.toUpperCase() === "FABQ" ||
    (!node.questionnaireId && Number(node.id) < 4000)
  );
}
export function NodeScreen({
  node,
  previousAnswer,
  draft,
  plan,
  busy,
  error,
  hasHistory,
  setDraft,
  submit,
  restart,
  back,
  loadPlan,
  playCrossoverVideo,
  saveExercises,
  savingExercises,
  exerciseSaveError,
  button,
  locale = "en",
}: ScreenProps & { previousAnswer?: string | null; locale?: ShoulderLocale }) {
  const { profile, flags } = draft;
  const actions = (action: ReactNode) => (
    <div className={`actions${(node.type === "diagnosis" && !node.handoff) || node.type === "info" ? "" : " assessment-action-bar"}`}>
      {hasHistory && (
        <div className="action-back">{button("Back", back, false, false, "button", false, true)}</div>
      )}
      <div className="action-main">{action}</div>
    </div>
  );
  let content: ReactNode;
  switch (node.type) {
    case "body_map":
      content =
        node.id === "0100" ? (
          <RegionPicker
            node={node}
            actions={actions}
            disabled={busy}
            onSelect={(value, sex, side) => {
              setDraft({
                ...draft,
                profile: side ? { ...profile, sex, affectedSide: side } : {},
                bodyMapProfile: Boolean(side),
              });
              submit({
                value,
              });
            }}
          />
        ) : ["0110", "0120", "0130", "0140"].includes(node.id) ? (
          <ShoulderPicker node={node} disabled={busy} locale={locale} onSelect={(value) => submit({ value })} />
        ) : (
          node.hotspots.map((option) => (
            <div className="motion-option" key={option.value}>
              {button(option.label, () =>
                submit({
                  value: option.value,
                }),
              )}
            </div>
          ))
        );
      break;
    case "patient_profile":
      content = (
        <PatientProfileStep
          node={node}
          draft={draft}
          plan={plan}
          busy={busy}
          error={error}
          hasHistory={hasHistory}
          setDraft={setDraft}
          submit={submit}
          restart={restart}
          back={back}
          loadPlan={loadPlan}
          button={button}
          actions={actions}
        />
      );
      break;
    case "screening":
      content = (
        <>
          {node.patientText && <p className="body question-subtext" lang={textLocale(node.patientText)} dir={textLocale(node.patientText) === "ur" ? "rtl" : "ltr"}>{node.patientText}</p>}
          {node.redFlags.map((flag) => (
            <div className="motion-option" key={flag.id}>
              {button(
                flag.text,
                () =>
                  setDraft({
                    ...draft,
                    noWarnings: false,
                    flags: flags.includes(flag.id)
                      ? flags.filter((id) => id !== flag.id)
                      : [...flags, flag.id],
                  }),
                flags.includes(flag.id),
                false,
                "checkbox",
              )}
            </div>
          ))}
          <div className="motion-option no-warnings">
            {button("None of these", () => setDraft({ ...draft, flags: [], noWarnings: !draft.noWarnings }),
              draft.noWarnings === true, false, "checkbox")}
          </div>
          {actions(
            button(
              "Continue",
              () =>
                submit({
                  selectedRedFlags: flags,
                }),
              false,
              !flags.length && !draft.noWarnings,
              "button",
              true,
            ),
          )}
        </>
      );
      break;
    case "question":
    case "self_test":
      content = (
        <>
          {node.patientText && (() => {
            const mixed = mixedPatientTextParts(node.id, locale, node.patientText);
            return <p className={`body question-subtext${node.type === "self_test" ? " movement-instructions" : ""}`} lang={mixed ? undefined : textLocale(node.patientText)} dir={mixed ? undefined : textLocale(node.patientText) === "ur" ? "rtl" : "ltr"}>{mixed ? <><span lang="ur" dir="rtl">{mixed.before}</span><span lang="en" dir="ltr">{mixed.raw}</span></> : node.type === "self_test" ? formatMovementInstructions(node.patientText) : node.patientText}</p>;
          })()}
          {node.options.map((option) => (
            <div className="motion-option" key={option.value}>
              {button(option.label, () =>
                submit({
                  value: option.value,
                }), previousAnswer === option.value, false, "button", false, false, true,
              )}
            </div>
          ))}
        </>
      );
      break;
    case "router":
    case "context_eval":
      content = (
        <>
          {node.options?.map((option) => (
            <div className="motion-option" key={option.value}>
              {button(option.label, () =>
                submit({
                  value: option.value,
                }), previousAnswer === option.value, false, "button", false, false, true,
              )}
            </div>
          ))}
          {!node.options?.length && (
            <>
              <p>{shoulderUiText(locale, "This step is unavailable. Please restart.")}</p>
              {button("Start Over", restart)}
            </>
          )}
        </>
      );
      break;
    case "questionnaire_eval":
      content = (
        <QuestionnaireStep
          node={node}
          draft={draft}
          plan={plan}
          busy={busy}
          error={error}
          hasHistory={hasHistory}
          setDraft={setDraft}
          submit={submit}
          restart={restart}
          back={back}
          loadPlan={loadPlan}
          button={button}
          actions={actions}
        />
      );
      break;
    case "diagnosis":
      content = (
          <ResultStep
          node={node}
          draft={draft}
          plan={plan}
          busy={busy}
          error={error}
          hasHistory={hasHistory}
          setDraft={setDraft}
          submit={submit}
          restart={restart}
          back={back}
          loadPlan={loadPlan}
          playCrossoverVideo={playCrossoverVideo}
          saveExercises={saveExercises}
          savingExercises={savingExercises}
          exerciseSaveError={exerciseSaveError}
          button={button}
          actions={actions}
          locale={locale}
        />
      );
      break;
    case "info":
      content = (
        <>
          {node.patientText && <p className="body" lang={textLocale(node.patientText)} dir={textLocale(node.patientText) === "ur" ? "rtl" : "ltr"}>{node.patientText}</p>}
          {actions(button("Start Over", restart))}
        </>
      );
      break;
  }
  return (
    <section className={`section${node.type === "self_test" ? " movement-section" : ""}${node.type === "diagnosis" && !node.handoff ? " diagnosis-section" : ""}`} aria-labelledby="step-title">
      <div className="assessment-heading"><h1 id="step-title" className="title" lang={textLocale(title(node, locale))} dir={textLocale(title(node, locale)) === "ur" ? "rtl" : "ltr"} tabIndex={-1}>
        {title(node, locale)}
      </h1></div>
      {node.type === "self_test" ? <><div className="movement-content">{content}</div><Movement alt={node.media?.alt ?? "Follow the movement instructions above."} displayAlt={shoulderMovementAlt(locale, node.id, node.media?.alt ?? "Follow the movement instructions above.")} /></> : content}
      {node.type === "diagnosis" && !node.handoff && hasHistory && (
        <div className="actions assessment-action-bar">
          {button("Back", back, false, false, "button", false, true)}
        </div>
      )}
      {hasHistory && node.id !== "0100" &&
        [
          "body_map",
          "question",
          "self_test",
          "router",
          "context_eval",
        ].includes(node.type) && (
          <div className="actions assessment-action-bar">
            {button("Back", back, false, false, "button", false, true)}
          </div>
        )}
    </section>
  );
}
