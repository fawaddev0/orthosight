import type { DecisionResponse, Node } from "./contracts";
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((x: unknown) => typeof x === "string");
const optionalString = (value: unknown): boolean =>
  value == null || typeof value === "string";
const optionalStrings = (value: unknown): boolean =>
  value == null || strings(value);
const media = (value: unknown): boolean =>
  value == null ||
  (object(value) &&
    typeof value.asset === "string" &&
    optionalString(value.alt) &&
    optionalString(value.type) &&
    optionalStrings(value.views));
const options = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.every(
    (x: unknown) =>
      object(x) && typeof x.value === "string" && typeof x.label === "string",
  );
export function isNode(value: unknown): value is Node {
  if (
    !object(value) ||
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    !optionalString(value.patientText)
  )
    return false;
  switch (value.type) {
    case "body_map":
      return (
        typeof value.saveTo === "string" &&
        media(value.media) &&
        options(value.hotspots) &&
        (value.hotspots as unknown[]).every(
          (x) => object(x) && typeof x.svgRegionId === "string",
        )
      );
    case "patient_profile":
      return (
        Array.isArray(value.fields) &&
        value.fields.every(
          (x: unknown) =>
            object(x) &&
            typeof x.key === "string" &&
            typeof x.label === "string" &&
            typeof x.required === "boolean" &&
            optionalString(x.helperText) &&
            (x.inputType === "single_select" ||
              x.inputType === "multi_select") &&
            options(x.options),
        )
      );
    case "screening":
      return (
        Array.isArray(value.redFlags) &&
        value.redFlags.every(
          (x: unknown) =>
            object(x) && typeof x.id === "string" && typeof x.text === "string",
        )
      );
    case "question":
    case "self_test":
      return (
        typeof value.questionText === "string" &&
        optionalString(value.safetyCue) &&
        (value.type !== "self_test" || media(value.media)) &&
        options(value.options)
      );
    case "router":
    case "context_eval":
    case "questionnaire_eval":
      return (
        optionalString(value.questionText) &&
        optionalString(value.questionnaireId) &&
        (value.options == null || options(value.options))
      );
    case "diagnosis":
      return (
        typeof value.primaryDiagnosis === "string" &&
        strings(value.differentials) &&
        typeof value.confidenceScore === "number" &&
        Number.isFinite(value.confidenceScore) &&
        optionalString(value.patientTitle) &&
        optionalString(value.clinicalName) &&
        optionalStrings(value.clinicalDifferentials) &&
        optionalStrings(value.nextSteps) &&
        (value.handoff == null ||
          (object(value.handoff) &&
            typeof value.handoff.nextLayer === "string" &&
            typeof value.handoff.nextNodeId === "string"))
      );
    case "info":
      return optionalString(value.patientTitle);
    default:
      return false;
  }
}
export function parseDecisionResponse(value: unknown): DecisionResponse {
  if (
    !object(value) ||
    !isNode(value.node) ||
    (value.nextNode !== null && !isNode(value.nextNode)) ||
    typeof value.complete !== "boolean" ||
    (value.diagnosis !== null &&
      (!isNode(value.diagnosis) || value.diagnosis.type !== "diagnosis")) ||
    (value.route !== null &&
      (!object(value.route) ||
        typeof value.route.sourceNodeId !== "string" ||
        typeof value.route.targetNodeId !== "string" ||
        !optionalString(value.route.answer))) ||
    !object(value.patientContext) ||
    !Object.values(value.patientContext).every(
      (x) => typeof x === "string" || typeof x === "boolean" || strings(x),
    )
  )
    throw new Error("The server returned an incompatible assessment.");
  return value as DecisionResponse;
}
export function parsePlan(value: unknown): import("./contracts").Plan {
  if (
    !object(value) ||
    typeof value.condition_id !== "string" ||
    (value.status !== "ready" && value.status !== "insufficient_evidence") ||
    !Array.isArray(value.exercises) ||
    !value.exercises.every(
      (item: unknown) =>
        object(item) &&
        typeof item.name === "string" &&
        (item.sets == null || typeof item.sets === "number") &&
        (item.reps == null || typeof item.reps === "number") &&
        typeof item.instructions === "string" &&
        typeof item.source_section_id === "string" &&
        typeof item.source_book === "string" &&
        typeof item.source_page_start === "number" &&
        typeof item.source_page_end === "number" &&
        typeof item.evidence_quote === "string",
    )
  )
    throw new Error("The server returned incompatible recommendations.");
  if (
    value.precautions !== undefined &&
    (!Array.isArray(value.precautions) ||
      !value.precautions.every(
        (item: unknown) =>
          object(item) &&
          typeof item.text === "string" &&
          typeof item.source_section_id === "string" &&
          typeof item.source_book === "string" &&
          typeof item.source_page_start === "number" &&
          Number.isInteger(item.source_page_start) &&
          typeof item.source_page_end === "number" &&
          Number.isInteger(item.source_page_end) &&
          typeof item.evidence_quote === "string",
      ))
  )
    throw new Error("The server returned incompatible recommendations.");
  return value as import("./contracts").Plan;
}
