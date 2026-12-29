import { afterEach, test, expect, vi } from "vitest";
import { decision, exercisePlan } from "./client";
import cases from "../test/fixtures/decision-cases.json";

afterEach(() => vi.restoreAllMocks());
test("posts to the configured decision endpoint", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => cases.cases[0]?.response,
  } as Response);
  const result = await decision({});
  expect(result.node.id).toBe("0100");
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/decision-tree?includeNeck=true&includeUpperBack=true",
    expect.objectContaining({ method: "POST", body: "{}" }),
  );
});
test("rejects server errors and invalid responses", async () => {
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce({ ok: false } as Response)
    .mockResolvedValueOnce({ ok: true, json: async () => ({}) } as Response);
  await expect(decision({})).rejects.toThrow();
  await expect(decision({})).rejects.toThrow();
});
test("posts full diagnosis and history to exercise endpoint", async () => {
  const response = { exercises: [], precautions: [], instructions: [] };
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue({ ok: true, json: async () => response } as Response);
  const diagnosis = {
    id: "4810",
    type: "diagnosis" as const,
    title: "Result",
    primaryDiagnosis: "Result",
    differentials: ["other"],
    confidenceScore: 0.8,
  };
  const body = {
    diagnosis,
    patient_history: "Age: Adult",
    questionnaire: [{ question_id: "1", question: "Pain?", answer: "0" }],
  };
  await expect(exercisePlan(body)).resolves.toEqual(response);
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/exercise-plan",
    expect.objectContaining({ body: JSON.stringify(body) }),
  );
});
test("rejects incompatible exercise recommendations", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => ({ status: "ready", exercises: [{}] }),
  } as Response);
  await expect(
    exercisePlan({
      diagnosis: {
        id: "4810",
        type: "diagnosis",
        title: "Result",
        primaryDiagnosis: "Result",
        differentials: [],
        confidenceScore: 1,
      },
      patient_history: "",
      questionnaire: [],
    }),
  ).rejects.toThrow();
});

test("aborts the request after 35 seconds and forwards caller cancellation", async () => {
  vi.useFakeTimers();
  try {
    const signals: AbortSignal[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      const signal = init?.signal;
      if (!signal) throw new Error("Missing cancellation");
      signals.push(signal);
      return new Promise((_resolve, reject) => {
        if (signal.aborted) reject(new DOMException("Aborted", "AbortError"));
        else
          signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
      });
    });
    const timed = expect(decision({})).rejects.toThrow("Aborted");
    await vi.advanceTimersByTimeAsync(35000);
    await timed;
    expect(signals[0]?.aborted).toBe(true);
    const controller = new AbortController();
    const cancelled = expect(decision({}, controller.signal)).rejects.toThrow(
      "Aborted",
    );
    controller.abort();
    await cancelled;
    expect(signals[1]?.aborted).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

test.each([
  ["", "/api"],
  ["https://backend.example", "https://backend.example/api"],
  ["https://backend.example/", "https://backend.example/api"],
  ["https://backend.example/api/", "https://backend.example/api"],
  ["/api/", "/api"],
])("preserves endpoint configuration %s", async (configured, expected) => {
  vi.stubEnv("VITE_API_BASE_URL", configured);
  vi.resetModules();
  try {
    const configuredClient = await import("./client");
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({
        ok: true,
        json: async () => cases.cases[0]!.response,
      } as Response);
    await configuredClient.decision({});
    expect(fetchMock).toHaveBeenCalledWith(
      `${expected}/decision-tree?includeNeck=true&includeUpperBack=true`,
      expect.objectContaining({ body: "{}" }),
    );
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});
