import { useLocale } from "../../locale";
import { RadioGroup } from "./RadioGroup";
import type { ReactNode } from "react";
import type { Node } from "../../api/contracts";
import type { ScreenProps } from "./screen-contract";
export function PatientProfileStep({
  node,
  draft,
  setDraft,
  submit,
  button,
  actions,
}: Omit<ScreenProps, "node"> & {
  node: Extract<Node, { type: "patient_profile" }>;
  actions: (action: ReactNode) => ReactNode;
}) {
  const { profile } = draft;
  const severityCheck = node.fields.some((field) => field.key === "irritabilityLevel");
  const severe = profile.irritabilityLevel === "severe_unable";
  const ur = useLocale().locale === "ur";
  const fields = node.fields
        .filter(
          (field) =>
            !(severityCheck && severe && (field.key === "pacingTrack" || field.key === "escalation")) &&
            !(
              draft.bodyMapProfile &&
              (field.key === "sex" || field.key === "affectedSide") &&
              typeof profile[field.key] === "string" &&
              field.options.some(
                (option) => option.value === profile[field.key],
              )
            ),
        );
  const required = (field: typeof fields[number]) => field.required ||
    (severityCheck && !severe && (field.key === "pacingTrack" || field.key === "escalation"));
  const missing = fields.filter(field => required(field) && !profile[field.key]?.length);
  const conflictingFields = new Set(fields.filter(field => {
    const selected = profile[field.key];
    return field.inputType === "multi_select" && Array.isArray(selected) &&
      selected.length > 1 && selected.includes("none");
  }).map(field => field.key));
  const first = missing[0];
  return (
    <>
      {node.patientText && <p className="body">{node.patientText}</p>}
      {fields.map((field) => (
          <div className="section question-section" key={field.key} id={`question-${field.key}`} tabIndex={-1}>
            <p className="label">
              {field.label}
              {required(field) ? " *" : ""}
            </p>
            {required(field) && field.inputType === "multi_select" && (
              <p id={`minimum-${field.key}`}>{ur ? "کم از کم ایک جواب منتخب کریں۔" : "Choose at least one answer."}</p>
            )}
            {conflictingFields.has(field.key) && (
              <p role="status">{ur ? "اگر کوئی جواب لاگو نہیں ہوتا تو صرف وہی اختیار چنیں۔" : "Choose the none option on its own."}</p>
            )}
            {field.key !== "healthHistory" && field.helperText && (
              <p>{field.helperText}</p>
            )}
            <RadioGroup
              label={field.label}
              required={required(field)}
              descriptionId={required(field) && field.inputType === "multi_select" ? `minimum-${field.key}` : undefined}
              checkbox={field.inputType === "multi_select"}
            >
              {field.options
                .filter(
                  (option) =>
                    field.key !== "dominantHand" ||
                    option.value !== "one_of_them",
                )
                .map((option) => {
                  const old = profile[field.key];
                  const active = Array.isArray(old)
                    ? old.includes(option.value)
                    : old === option.value;
                  return (
                    <div className="motion-option" key={option.value}>
                      {button(
                        option.label,
                        () => {
                          if (field.inputType === "single_select")
                            setDraft({
                              ...draft,
                              profile: {
                                ...profile,
                                [field.key]: option.value,
                              },
                            });
                          else {
                            const current = Array.isArray(old) ? old : [];
                            const next = active
                              ? current.filter((v) => v !== option.value)
                              : option.value === "none"
                                ? ["none"]
                                : [
                                    ...current.filter((v) => v !== "none"),
                                    option.value,
                                  ];
                            setDraft({
                              ...draft,
                              profile: {
                                ...profile,
                                [field.key]: next,
                              },
                            });
                          }
                        },
                        active,
                        false,
                        field.inputType === "single_select"
                          ? "radio"
                          : "checkbox",
                      )}
                    </div>
                  );
                })}
            </RadioGroup>
          </div>
        ))}
      {first && <div className="missing-answers">
        <span role="status">{ur ? `باقی لازمی سوالات: ${missing.length}` : `Required questions remaining: ${missing.length}`}</span>
        <button type="button" onClick={() => {
          const section = document.getElementById(`question-${first.key}`);
          section?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
          section?.scrollIntoView?.({ block: "start" });
        }}>{ur ? "پہلے نامکمل سوال پر جائیں" : "Go to first unanswered question"}</button>
      </div>}
      {actions(
        button(
          "Continue",
          () =>
            submit({
              profile,
            }),
          false,
          missing.length > 0 || conflictingFields.size > 0,
          "button",
          true,
        ),
      )}
    </>
  );
}
