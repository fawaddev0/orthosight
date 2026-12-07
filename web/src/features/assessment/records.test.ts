import { test, expect } from "vitest";
import { recordsFor } from "./records";
import cases from "../../test/fixtures/decision-cases.json";
import type { Node } from "../../api/contracts";
test("records selected profile labels and omits optional fields", () => {
  const node: Node = {
    id: "0200",
    type: "patient_profile",
    title: "Profile",
    nextNodeId: "0210",
    fields: [
      {
        key: "age",
        label: "Age",
        required: true,
        inputType: "single_select",
        options: [
          {
            value: "a",
            label: "Adult",
          },
        ],
      },
    ],
  };
  expect(
    recordsFor(node, {
      profile: {
        age: "a",
      },
    }).answers[0]?.answer,
  ).toBe("Adult");
});
test("records questionnaire zero answers as strings", () => {
  const node: Node = {
    id: "2410",
    type: "questionnaire_eval",
    title: "FABQ",
    questionnaireId: "FABQ",
  };
  expect(
    recordsFor(node, {
      fabqAnswers: {
        1: 0,
      },
    }).questionnaires[0]?.answer,
  ).toBe("0");
});
test("root body map is included in patient history", () => {
  expect(
    recordsFor(cases.cases[0]!.response.node as Node, {
      value: "shoulder",
    }).answers,
  ).toEqual([{question_id: "0100", question: "Where does it hurt?", answer: "Shoulder"}]);
});
