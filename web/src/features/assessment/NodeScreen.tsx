import type { ReactNode } from "react";
import type { Node } from "../../api/contracts";
import type { ScreenProps } from "./screen-contract";
export type { Button } from "./screen-contract";
import { PatientProfileStep } from "./PatientProfileStep";
import { QuestionnaireStep } from "./QuestionnaireStep";
import { ResultStep } from "./ResultStep";
import { RegionPicker } from "./body-map/RegionPicker";
import { Movement } from "./Movement";
function phase(node: Node): string {
  return node.type === "info"
    ? "Coming soon"
    : node.id.startsWith("0")
      ? "Getting started"
      : Number(node.id) < 1000
        ? "Safety check"
        : Number(node.id) < 3000
          ? "Your history"
          : Number(node.id) < 4000
            ? "Movement check"
            : "Your next steps";
}
function title(node: Node): string {
  return node.type === "questionnaire_eval"
    ? isFabq(node)
      ? "How do you feel about movement?"
      : "How is your shoulder affecting daily life?"
    : "patientTitle" in node && node.patientTitle
      ? node.patientTitle
      : node.title;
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
}: ScreenProps) {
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
                profile: {
                  ...profile,
                  sex,
                  affectedSide: side,
                },
                bodyMapProfile: true,
              });
              submit({
                value,
              });
            }}
          />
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
          {node.redFlags.map((flag) => (
            <div className="motion-option" key={flag.id}>
              {button(
                flag.text,
                () =>
                  setDraft({
                    ...draft,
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
          {!["E100", "E110", "E120"].includes(node.id) && node.patientText && (
            <p className="body">{node.patientText}</p>
          )}
          {actions(
            button(
              flags.length ? "Continue" : "None of these",
              () =>
                submit({
                  selectedRedFlags: flags,
                }),
              false,
              false,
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
          <p className="label question-label">{node.questionText}</p>
          {node.patientText && <p className="body">{node.patientText}</p>}
          {node.safetyCue && <p className="body">{node.safetyCue}</p>}
          {node.type === "self_test" && (
            <Movement
              alt={node.media?.alt ?? "Follow the movement instructions above."}
            />
          )}
          {node.options.map((option) => (
            <div className="motion-option" key={option.value}>
              {button(option.label, () =>
                submit({
                  value: option.value,
                }),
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
          {node.questionText && (
            <p className="label question-label">{node.questionText}</p>
          )}
          {node.options?.map((option) => (
            <div className="motion-option" key={option.value}>
              {button(option.label, () =>
                submit({
                  value: option.value,
                }),
              )}
            </div>
          ))}
          {!node.options?.length && (
            <>
              <p>This step is unavailable. Please restart.</p>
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
        />
      );
      break;
    case "info":
      content = (
        <>
          {node.patientText && <p className="body">{node.patientText}</p>}
          {actions(button("Start Over", restart))}
        </>
      );
      break;
  }
  return (
    <section className="section" aria-labelledby="step-title">
      <p className="eyebrow">{phase(node)}</p>
      <h1 id="step-title" className="title" tabIndex={-1}>
        {title(node)}
      </h1>
      {content}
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
