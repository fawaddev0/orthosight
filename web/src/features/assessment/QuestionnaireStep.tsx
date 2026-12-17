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
        <fieldset className="section question-section motion-option" key={item.id}>
          <legend className="label">
            {item.id}. {item.text}
          </legend>
          <RadioGroup className="ratings" label={item.text}>
            {(fabq ? ["0", "1", "2", "3", "4", "5", "6"] : labels(item.id)).map(
              (label, index) => {
                const value = fabq ? index : index + 1;
                const selected = ratings[item.id] === value;
                const accessible = fabq
                  ? `${item.text}: ${value}${value === 0 ? ", completely disagree" : value === 3 ? ", unsure" : value === 6 ? ", completely agree" : ""}`
                  : `${value} — ${label}`;
                return (
                  <button
                    type="button"
                    className={`rating${fabq ? "" : " quick-rating"}${selected ? (fabq ? " rating-selected" : " quick-selected") : ""}`}
                    key={value}
                    role="radio"
                    aria-label={accessible}
                    aria-checked={selected}
                    disabled={busy}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        ratings: {
                          ...ratings,
                          [item.id]: value,
                        },
                      })
                    }
                  >
                    {fabq ? label : `${value} — ${label}`}
                  </button>
                );
              },
            )}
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
