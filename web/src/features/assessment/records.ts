import type { components } from "../../api/generated";
import type { DecisionRequest, Node } from "../../api/contracts";
import { FABQ_ITEMS, QUICKDASH_ITEMS } from "./questionnaires";
type RecordItem = components["schemas"]["QuestionnaireResponse"];
export function recordsFor(
  node: Node,
  payload: DecisionRequest,
): {
  answers: RecordItem[];
  questionnaires: RecordItem[];
} {
  const answers: RecordItem[] = [];
  const questionnaires: RecordItem[] = [];
  if (node.type === "body_map" && payload.value != null) {
    answers.push({question_id: node.id, question: node.title, answer: node.hotspots.find(item => item.value === payload.value)?.label ?? payload.value});
  } else if (node.type === "patient_profile" && payload.profile) {
    for (const field of node.fields) {
      const value = payload.profile[field.key];
      if (value === undefined) continue;
      answers.push({
        question_id: `${node.id}:${field.key}`,
        question: field.label,
        answer: (Array.isArray(value) ? value : [value])
          .map(
            (choice) =>
              field.options.find((option) => option.value === choice)?.label ??
              choice,
          )
          .join(", "),
      });
    }
  } else if (node.type === "screening") {
    answers.push({
      question_id: node.id,
      question: node.title,
      answer:
        node.redFlags
          .filter((flag) => payload.selectedRedFlags?.includes(flag.id))
          .map((flag) => flag.text)
          .join("; ") || "None of these apply",
    });
  } else if (
    (node.type === "question" || node.type === "self_test") &&
    payload.value != null
  ) {
    questionnaires.push({
      question_id: node.id,
      question: node.questionText,
      answer:
        node.options.find((option) => option.value === payload.value)?.label ??
        payload.value,
    });
  } else if (node.type === "questionnaire_eval") {
    const ratings = payload.fabqAnswers ?? payload.quickdashAnswers ?? {};
    const items = payload.fabqAnswers ? FABQ_ITEMS : QUICKDASH_ITEMS;
    for (const item of items)
      if (ratings[item.id] !== undefined)
        questionnaires.push({
          question_id: `${node.id}:${item.id}`,
          question: item.text,
          answer: String(ratings[item.id]),
        });
  }
  return {
    answers,
    questionnaires,
  };
}

export function contextForPath(path: {node: Node; request?: DecisionRequest}[]) {
  const records = path.map(step => {
    if (step.request === undefined) throw new Error("Missing assessment answer; restart the assessment.");
    return recordsFor(step.node, step.request);
  });
  return {patient_history: JSON.stringify(records.flatMap(item => item.answers)), questionnaire: records.flatMap(item => item.questionnaires)};
}
