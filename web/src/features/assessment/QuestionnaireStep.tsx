import { RadioGroup } from "./RadioGroup";
import type { ReactNode } from "react";
import type { Node } from "../../api/contracts";
import type { ScreenProps } from "./screen-contract";
import { FABQ_ITEMS, QUICKDASH_ITEMS } from "./questionnaires";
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
export function QuestionnaireStep({
  node,
  draft,
  busy,
  setDraft,
  submit,
  button,
  actions,
}: Omit<ScreenProps, "node"> & {
  node: Extract<Node, { type: "questionnaire_eval" }>;
  actions: (action: ReactNode) => ReactNode;
}) {
  const { ratings } = draft;

  const fabq = isFabq(node);
  const items = fabq ? FABQ_ITEMS : QUICKDASH_ITEMS;
  const labels = (id: number) =>
    id <= 6
      ? [
          "No difficulty",
          "Mild difficulty",
          "Moderate difficulty",
          "Severe difficulty",
          "Unable to do",
        ]
      : id <= 8 || id === 11
        ? [
            "Not at all",
            "Slightly",
            "Moderately",
            "Quite a bit",
            "Extremely / Unable",
          ]
        : ["None", "Mild", "Moderate", "Severe", "Extreme"];
  return (
    <>
      <p className="body">
        {fabq
          ? "Choose how much you agree, from 0 (completely disagree) to 6 (completely agree). 3 means unsure."
          : "Think about your symptoms and activities over the past week."}
      </p>
      {items.map((item) => (
        <fieldset className={`section question-section motion-option${fabq ? " fabq-question" : ""}`} key={item.id}>
          <legend className="label">
            {item.id}. {item.text}
          </legend>
          <RadioGroup className="rating-buttons" label={item.text}>
            {(fabq ? ["0", "1", "2", "3", "4", "5", "6"] : labels(item.id)).map((label, index) => {
              const value = fabq ? index : index + 1;
              const description = fabq ? (value === 0 ? "Completely disagree" : value === 3 ? "Unsure" : value === 6 ? "Completely agree" : "") : label;
              return <div className="rating-choice" key={value}><button type="button" role="radio" aria-checked={ratings[item.id] === value} aria-label={`${value}${description ? ` — ${description}` : ""}`} className={`rating-button${ratings[item.id] === value ? " selected" : ""}`} disabled={busy} onClick={() => setDraft({ ...draft, ratings: { ...ratings, [item.id]: value } })}>
                {value}
              </button>{description && <span className="rating-description">{description}</span>}</div>;
            })}
          </RadioGroup>
        </fieldset>
      ))}
      {actions(
        button(
          "Continue",
          () =>
            submit(
              fabq
                ? {
                    fabqAnswers: ratings,
                  }
                : {
                    quickdashAnswers: ratings,
                  },
            ),
          false,
          items.some((item) => ratings[item.id] === undefined),
          "button",
          true,
        ),
      )}
    </>
  );
}
