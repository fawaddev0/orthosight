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
  return (
    <>
      {node.patientText && <p className="body">{node.patientText}</p>}
      {node.fields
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
        )
        .map((field) => (
          <fieldset className="section question-section" key={field.key}>
            <legend className="label">
              {field.label}
              {field.required ? " *" : ""}
            </legend>
            {field.key !== "healthHistory" && field.helperText && (
              <p>{field.helperText}</p>
            )}
            <RadioGroup
              label={field.label}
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
          </fieldset>
        ))}
      {actions(
        button(
          "Continue",
          () =>
            submit({
              profile,
            }),
          false,
          (severityCheck && !severe && (!profile.pacingTrack || !profile.escalation)) || node.fields.some(
            (f) =>
              f.required &&
              (!profile[f.key] ||
                (Array.isArray(profile[f.key]) &&
                  profile[f.key]?.length === 0)),
          ),
          "button",
          true,
        ),
      )}
    </>
  );
}
