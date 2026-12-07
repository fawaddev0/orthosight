import { test, expect } from "vitest";
import { parseSnapshot } from "./repository";
import { apiBase } from "../api/client";
import cases from "../test/fixtures/decision-cases.json";
const snapshot = () => ({
  version: 1,
  origin: apiBase,
  step: {
    node: cases.cases[0]?.response.node,
    context: {},
    answers: [],
    questionnaires: [],
  },
  history: [],
  draft: {
    profile: {},
    flags: [],
    ratings: {},
  },
  plan: null,
});
test("accepts a compatible snapshot", () => {
  expect(parseSnapshot(snapshot()).step.node.id).toBe("0100");
});
test("rejects corrupt drafts and a changed API origin", () => {
  expect(() =>
    parseSnapshot({
      ...snapshot(),
      draft: {
        profile: {},
        flags: [3],
        ratings: {},
      },
    }),
  ).toThrow();
  expect(() =>
    parseSnapshot({
      ...snapshot(),
      origin: "https://example.com/api",
    }),
  ).toThrow();
  expect(() =>
    parseSnapshot({
      ...snapshot(),
      plan: {
        status: "ready",
      },
    }),
  ).toThrow();
});
test("validates saved body selection", () => {
  const draft = {
    profile: {
      sex: "female",
      affectedSide: "left",
    },
    flags: [],
    ratings: {},
    bodyMapProfile: true,
  };
  expect(
    parseSnapshot({
      ...snapshot(),
      draft,
    }).draft,
  ).toEqual(draft);
  expect(() =>
    parseSnapshot({
      ...snapshot(),
      draft: {
        ...draft,
        profile: {
          sex: "female",
          affectedSide: "both",
        },
      },
    }),
  ).toThrow();
});
