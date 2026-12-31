import { beforeEach, test, expect, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useAssessment } from "./useAssessment";
import { decision } from "../../api/client";
import {
  deleteSnapshot,
  loadSnapshot,
  saveSnapshot,
} from "../../storage/repository";
import cases from "../../test/fixtures/decision-cases.json";
import type { DecisionResponse } from "../../api/contracts";
vi.mock("../../api/client", () => ({
  apiBase: "https://orthosight.vercel.app/api",
  decision: vi.fn(),
  exercisePlan: vi.fn(),
}));
vi.mock("../../storage/repository", () => ({
  loadSnapshot: vi.fn(),
  saveSnapshot: vi.fn(),
  deleteSnapshot: vi.fn(),
  discardUnavailableSnapshot: vi.fn(),
  emptyDraft: () => ({
    profile: {},
    flags: [],
    ratings: {},
  }),
}));
const first = cases.cases[0]!.response as DecisionResponse;
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadSnapshot).mockResolvedValue(null);
  vi.mocked(saveSnapshot).mockResolvedValue();
  vi.mocked(deleteSnapshot).mockResolvedValue();
  vi.mocked(decision).mockResolvedValue(first);
});
test("loads root after storage hydration and saves it", async () => {
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe("0100"));
  expect(decision).toHaveBeenCalledWith({});
  expect(saveSnapshot).toHaveBeenCalled();
});
test("logs the underlying error when assessment startup fails", async () => {
  const error = new Error("network unavailable");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(decision).mockRejectedValueOnce(error);
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(log).toHaveBeenCalledWith("Could not start assessment:", error);
  log.mockRestore();
});
test("keeps current step and draft after failed submission", async () => {
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe("0100"));
  await act(() =>
    result.current.setDraft({
      profile: {},
      flags: ["draft"],
      ratings: {},
    }),
  );
  vi.mocked(decision).mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    await result.current.advance({
      value: "shoulder",
    });
  });
  expect(result.current.step?.node.id).toBe("0100");
  expect(result.current.draft.flags).toEqual(["draft"]);
  expect(result.current.error).toBeTruthy();
});
test("restores saved drafts offline and validates before advancing", async () => {
  const saved = {
    version: 1 as const,
    origin: "https://orthosight.vercel.app/api",
    step: {
      node: first.node,
      context: first.patientContext,
      answers: [],
      questionnaires: [],
    },
    history: [],
    draft: {
      profile: {},
      flags: ["draft"],
      ratings: {},
    },
    plan: null,
  };
  vi.mocked(loadSnapshot).mockResolvedValue(saved);
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.saved).not.toBeNull());
  await act(async () => {
    await result.current.resume();
  });
  expect(result.current.step?.node.id).toBe("0100");
  expect(result.current.draft.flags).toEqual(["draft"]);
  expect(decision).not.toHaveBeenCalled();
  vi.mocked(decision).mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    await result.current.advance({
      value: "shoulder",
    });
  });
  expect(decision).toHaveBeenCalledTimes(1);
  expect(decision).toHaveBeenCalledWith({});
  expect(result.current.step?.node.id).toBe("0100");
  expect(result.current.draft.flags).toEqual(["draft"]);
});
test("offers explicit recovery when saved storage cannot be read", async () => {
  vi.mocked(loadSnapshot).mockRejectedValueOnce(new Error("lost key"));
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.storageError).toBe(true));
  expect(decision).not.toHaveBeenCalled();
});
test("blocks advancement when the saved path changed", async () => {
  const saved = {
    version: 1 as const,
    origin: "https://orthosight.vercel.app/api",
    step: {
      node: first.node,
      context: first.patientContext,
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
  };
  vi.mocked(loadSnapshot).mockResolvedValue(saved);
  vi.mocked(decision).mockResolvedValue({
    ...first,
    node: {
      ...first.node,
      title: "Changed assessment",
    },
  });
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.saved).not.toBeNull());
  await act(async () => {
    await result.current.resume();
  });
  await act(async () => {
    await result.current.advance({
      value: "shoulder",
    });
  });
  expect(decision).toHaveBeenCalledTimes(1);
  expect(result.current.step?.node.id).toBe("0100");
  expect(result.current.error).toMatch(/verify saved progress/);
});
test("ignores a decision response that arrives after restart", async () => {
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe("0100"));
  let resolveRequest: (value: DecisionResponse) => void = () => {};
  vi.mocked(decision)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    )
    .mockResolvedValueOnce(first);
  let pending: Promise<void> = Promise.resolve();
  await act(() => {
    pending = result.current.advance({
      value: "shoulder",
    });
  });
  await act(async () => {
    await result.current.start();
  });
  await act(async () => {
    resolveRequest({
      ...first,
      nextNode: {
        ...first.node,
        id: "old",
      },
    });
    await pending;
  });
  expect(result.current.step?.node.id).toBe("0100");
  expect(result.current.history).toHaveLength(0);
});
test("ignores a saved assessment loaded after starting over", async () => {
  const saved = {
    version: 1 as const,
    origin: "https://orthosight.vercel.app/api",
    step: {
      node: first.node,
      context: first.patientContext,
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
  };
  let resolveLoad: (value: typeof saved) => void = () => {};
  vi.mocked(loadSnapshot).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveLoad = resolve;
      }),
  );
  const { result } = await renderHook(() => useAssessment());
  await act(async () => {
    await result.current.start();
  });
  await act(async () => {
    resolveLoad(saved);
  });
  expect(result.current.step?.node.id).toBe("0100");
  expect(result.current.saved).toBeNull();
});
test("carries figure sex and side through both body-map steps without sending them early", async () => {
  const rootResponse = cases.cases[1]!.response as DecisionResponse;
  if (!rootResponse.nextNode) throw new Error("Missing detail fixture");
  const profile = {
    id: "0200",
    type: "patient_profile" as const,
    title: "About You",
    nextNodeId: "0210",
    fields: [],
  };
  const detailResponse: DecisionResponse = {
    ...rootResponse,
    node: rootResponse.nextNode,
    nextNode: profile,
    patientContext: {
      primaryRegion: "shoulder",
      painSubRegion: "front_shoulder",
    },
  };
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe("0100"));
  await act(() =>
    result.current.setDraft({
      profile: {
        sex: "female",
        affectedSide: "left",
      },
      flags: [],
      ratings: {},
      bodyMapProfile: true,
    }),
  );
  vi.mocked(decision)
    .mockResolvedValueOnce(rootResponse)
    .mockResolvedValueOnce(detailResponse);
  await act(async () => {
    await result.current.advance({
      value: "shoulder",
    });
  });
  expect(result.current.draft.profile).toEqual({
    sex: "female",
    affectedSide: "left",
  });
  await act(async () => {
    await result.current.advance({
      value: "front_shoulder",
    });
  });
  expect(result.current.step?.node.id).toBe("0200");
  expect(result.current.draft.profile).toEqual({
    sex: "female",
    affectedSide: "left",
  });
  expect(decision).toHaveBeenLastCalledWith(
    expect.objectContaining({
      patientContext: {
        primaryRegion: "shoulder",
      },
    }),
  );
});

test("preserves shoulder side after returning to the detail screen", async () => {
  const rootResponse = cases.cases[1]!.response as DecisionResponse;
  if (!rootResponse.nextNode) throw new Error("Missing detail fixture");
  const profile = { id: "0200_shoulder", type: "patient_profile" as const, title: "Shoulder", nextNodeId: "0300", fields: [] };
  const detailResponse: DecisionResponse = { ...rootResponse, node: rootResponse.nextNode, nextNode: profile };
  const { result } = renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe("0100"));
  act(() => result.current.setDraft({ profile: { sex: "female", affectedSide: "left" }, flags: [], ratings: {}, bodyMapProfile: true }));
  vi.mocked(decision).mockResolvedValueOnce(rootResponse).mockResolvedValue(detailResponse);
  await act(async () => { await result.current.advance({ value: "shoulder" }); });
  await act(async () => { await result.current.advance({ value: "front_shoulder" }); });
  act(() => result.current.back());
  await act(async () => { await result.current.advance({ value: "front_shoulder" }); });
  expect(result.current.draft.profile.affectedSide).toBe("left");
  expect(result.current.draft.bodyMapProfile).toBe(true);
});

test("guards duplicate submissions and retries the original payload once after failure", async () => {
  const { result } = renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step).not.toBeNull());
  let rejectPending: (error: Error) => void = () => {};
  vi.mocked(decision).mockImplementationOnce(
    () =>
      new Promise((_resolve, reject) => {
        rejectPending = reject;
      }),
  );
  let pending = Promise.resolve();
  await act(() => {
    pending = result.current.advance({ value: "shoulder" });
  });
  await act(async () => {
    await result.current.advance({ value: "elbow" });
  });
  expect(decision).toHaveBeenCalledTimes(2);
  await act(async () => {
    rejectPending(new Error("offline"));
    await pending;
  });
  vi.mocked(decision).mockResolvedValueOnce(
    cases.cases[1]!.response as DecisionResponse,
  );
  await act(async () => {
    result.current.retry();
  });
  await waitFor(() => expect(result.current.step?.node.id).toBe("0110"));
  expect(decision).toHaveBeenLastCalledWith(
    expect.objectContaining({ value: "shoulder", nodeId: "0100" }),
  );
  expect(result.current.canRetry).toBe(false);
});
test("restores profile answers on Back but resets questionnaire draft", async () => {
  const profile = {
    id: "0200",
    type: "patient_profile" as const,
    title: "About",
    fields: [],
    nextNodeId: "0210",
  };
  const questionnaire = {
    id: "2400",
    type: "questionnaire_eval" as const,
    title: "Score",
    questionnaireId: "FABQ",
  };
  const saved = {
    version: 1 as const,
    origin: "https://orthosight.vercel.app/api",
    step: { node: questionnaire, context: {}, answers: [], questionnaires: [] },
    history: [
      {
        node: profile,
        context: {},
        answers: [],
        questionnaires: [],
        request: { profile: { sex: "female", affectedSide: "left" } },
        bodyMapProfile: true,
      },
    ],
    draft: { profile: {}, flags: [], ratings: { 1: 6 } },
    plan: null,
  };
  vi.mocked(loadSnapshot).mockResolvedValueOnce(saved);
  const { result } = renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.saved).not.toBeNull());
  await act(() => result.current.resume());
  act(() => result.current.back());
  expect(result.current.draft.profile).toEqual({
    sex: "female",
    affectedSide: "left",
  });
  expect(result.current.draft.ratings).toEqual({});
  expect(result.current.draft.bodyMapProfile).toBe(true);
});
test("save failure retains live draft and retry saving persists the latest state", async () => {
  const { result } = renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step).not.toBeNull());
  vi.mocked(saveSnapshot).mockRejectedValueOnce(new Error("quota"));
  await act(() =>
    result.current.setDraft({
      profile: { sex: "female" },
      flags: [],
      ratings: {},
    }),
  );
  await waitFor(() =>
    expect(result.current.saveError).toMatch(/Could not save/),
  );
  expect(result.current.draft.profile.sex).toBe("female");
  await act(() => result.current.retrySave());
  await waitFor(() => expect(result.current.saveError).toBeNull());
  expect(saveSnapshot).toHaveBeenLastCalledWith(
    expect.objectContaining({
      draft: expect.objectContaining({ profile: { sex: "female" } }),
    }),
  );
});

test("skips handoffs and restores screening selections when navigating back", async () => {
  const screening: DecisionResponse["node"] = {
    id: "100", type: "screening", title: "Screening", patientText: "Choose any",
    redFlags: [{ id: "101", text: "Symptom", nextNodeId: "999" }], defaultNextNodeId: "110",
  };
  const handoff: DecisionResponse["node"] = {
    id: "1800", type: "diagnosis", title: "Next layer", primaryDiagnosis: "Continue",
    differentials: [], confidenceScore: 100, handoff: { nextLayer: "2", nextNodeId: "2000" },
  };
  const next: DecisionResponse["node"] = {
    id: "2000", type: "question", title: "History", questionText: "How long?",
    options: [{ value: "weeks", label: "Weeks", nextNodeId: "2100" }],
  };
  vi.mocked(decision).mockResolvedValueOnce({ ...first, node: screening })
    .mockResolvedValueOnce({ ...first, node: screening, nextNode: handoff })
    .mockResolvedValueOnce({ ...first, node: handoff, nextNode: next });
  const { result } = renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe("100"));
  await act(async () => { await result.current.advance({ selectedRedFlags: ["101"] }); });
  expect(result.current.step?.node.id).toBe("2000");
  act(() => result.current.back());
  expect(result.current.step?.node.id).toBe("100");
  expect(result.current.draft.flags).toEqual(["101"]);
});

test.each([
  ["E220", "1", "E3000"],
  ["E240", "2", "E3500"],
  ["W240", "2", "W3500"],
  ["W212", "2", "W3814"],
])("opens the self-test directly from %s", async (triageId, answer, testId) => {
  const triage: DecisionResponse["node"] = {
    id: triageId,
    type: "question",
    title: "Symptom check",
    questionText: "What symptoms do you notice?",
    options: [{ value: answer, label: "Continue to movement check", nextNodeId: testId }],
  };
  const selfTest: DecisionResponse["node"] = {
    id: testId,
    type: "self_test",
    title: "Movement check",
    questionText: "Does this cause pain?",
    options: [],
  };
  vi.mocked(decision).mockResolvedValueOnce({ ...first, node: triage })
    .mockResolvedValueOnce({ ...first, node: triage, nextNode: selfTest });
  const { result } = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe(triageId));
  await act(async () => { await result.current.advance({ value: answer }); });
  expect(result.current.step?.node).toEqual(selfTest);
  expect(decision).toHaveBeenCalledTimes(2);
  act(() => result.current.back());
  expect(result.current.step?.node.id).toBe(triageId);
});

test.each([
  [false, false, false, true],
  [false, false, true, true],
  [true, false, false, false],
  [false, true, false, false],
])("saved legacy root replay accepts known changes (title=%s, other hotspot=%s, old upper back=%s)", async (changeTitle, changeOther, oldUpperBack, allowed) => {
  if (first.node.type !== "body_map") throw new Error("Expected body map fixture");
  const legacy = first.node;
  const upperBack = { value: "upper_back", label: "Upper Back", enabled: true, svgRegionId: "region_upper_back", nextNodeId: "0150" };
  const live = {
    ...legacy,
    title: changeTitle ? "Changed assessment" : legacy.title,
    hotspots: [...legacy.hotspots.map((spot) => spot.value === "neck"
      ? { ...spot, label: "Neck", enabled: true, nextNodeId: "0140" }
      : changeOther && spot.value === "shoulder" ? { ...spot, label: "Changed shoulder" } : spot),
      upperBack],
  };
  const saved = {
    version: 1 as const,
    origin: "https://orthosight.vercel.app/api",
    step: {
      node: oldUpperBack ? {
        ...legacy,
        hotspots: [...legacy.hotspots, { ...upperBack, nextNodeId: "UB100" }],
      } : legacy,
      context: first.patientContext,
      answers: [],
      questionnaires: [],
    },
    history: [], draft: { profile: {}, flags: [], ratings: {} }, plan: null,
  };
  vi.mocked(loadSnapshot).mockResolvedValue(saved);
  vi.mocked(decision)
    .mockResolvedValueOnce({ ...first, node: live })
    .mockResolvedValueOnce({ ...first, node: live, nextNode: { ...live, id: "0110" } });
  const { result } = renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.saved).not.toBeNull());
  await act(async () => result.current.resume());
  await act(async () => result.current.advance({ value: "shoulder" }));
  if (allowed) {
    expect(result.current.step?.node.id).toBe("0110");
    expect(result.current.error).toBeNull();
  } else {
    expect(result.current.step?.node.id).toBe("0100");
    expect(result.current.error).toMatch(/verify saved progress/);
  }
});
