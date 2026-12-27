import wrist1 from "../../../../data/wrist/wrist_layer1.json";
import wrist3 from "../../../../data/wrist/wrist_layer3.json";
import elbow1 from "../../../../data/elbow/elbow_layer1.json";
import elbow3 from "../../../../data/elbow/elbow_layer3.json";
import neck1 from "../../../../data/neck/neck_layer1.json";
import neck3 from "../../../../data/neck/neck_layer3.json";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { DecisionRequest, DecisionResponse, Node } from "../../api/contracts";
import { decision, exercisePlan } from "../../api/client";
import { Assessment } from "../../App";
import { deleteSnapshot, loadSnapshot, saveSnapshot } from "../../storage/repository";
import { isRawEnglishDiagnosisText, localizeShoulderNode, mixedDiagnosisParts } from "./shoulder-copy";

vi.mock("../../api/client", () => ({ apiBase: "https://example.test/api", decision: vi.fn(), exercisePlan: vi.fn() }));
vi.mock("../../storage/repository", () => ({
  deleteSnapshot: vi.fn(async () => undefined),
  discardUnavailableSnapshot: vi.fn(async () => undefined),
  loadSnapshot: vi.fn(async () => null),
  saveSnapshot: vi.fn(async () => undefined),
  emptyDraft: () => ({ profile: {}, flags: [], ratings: {} }),
}));

const pickerNode: Node = {
  id: "0110",
  type: "body_map",
  title: "Pinpoint Your Shoulder Pain",
  patientText: "Tap the spot on your shoulder that bothers you most.",
  media: { asset: "assets/shoulder_zoom_map.svg" },
  saveTo: "painSubRegion",
  hotspots: [{ value: "outer_arm", label: "Outer shoulder or side of upper arm", svgRegionId: "shoulder_outer", nextNodeId: "0200_shoulder" }],
};
const profileNode: Node = {
  id: "0200_shoulder",
  type: "patient_profile",
  title: "Your Shoulder Symptoms",
  patientText: "Tell us what your shoulder feels like.",
  fields: [{ key: "mainFeeling", label: "What does your shoulder mainly feel like?", inputType: "single_select", required: true, options: [{ value: "stiff", label: "Stiff and hard to lift or turn" }] }],
  nextNodeId: "0300",
};
const movementNode: Node = {
  id: "3000",
  type: "self_test",
  title: "Overhead Lift Check (Alone vs. Helped)",
  questionText: "How far can you lift your arm?",
  patientText: "1. Raise your sore arm forward and overhead on its own. 2. Now help lift it with your good hand.",
  safetyCue: "Stop if sharp pain.",
  media: { asset: "assets/tests/shoulder_assisted_flexion.gif", alt: "Overhead Lift Check (Alone vs. Helped)" },
  options: [{ value: "1", label: "Both ways stop early", nextNodeId: "3100" }],
};
const screeningNode: Node = {
  id: "100", type: "screening", title: "Quick Safety Check", patientText: "Before trying any movements, select all groups that apply to you. Leave blank if none apply.",
  redFlags: [{ id: "rf_infection", text: "Fever, chills, unexplained weight loss, or a hot, red, swollen, or draining shoulder.", nextNodeId: "999" }], defaultNextNodeId: "150",
};
const warningDiagnosis: Node = {
  id: "999", type: "diagnosis", title: "Urgent Same-Day Medical Care", patientTitle: "Please Get Medical Care Today",
  primaryDiagnosis: "You selected a warning sign that needs medical care today. Do not try shoulder exercises until a doctor says it is safe.",
  clinicalName: "Red Flag Positive - Medical Referral Required", differentials: [], confidenceScore: 100,
  nextSteps: ["Seek urgent same-day medical care.", "Do not start shoulder stretches or strengthening until you have medical advice."],
};
const planDiagnosis: Node = {
  id: "4810_high", type: "diagnosis", title: "Frozen Shoulder: Painful Stage", patientTitle: "Frozen Shoulder: Painful Stage",
  primaryDiagnosis: "Start with gentle, comfortable movement while your shoulder is painful.",
  clinicalName: "Conservative Home Program - Adhesive Capsulitis (High Irritability)",
  nextSteps: ["Try a warm shower, gentle arm swings, and assisted movement within comfort. Do not force a stretch."],
  differentials: ["Shoulder pain needing an in-person check"], confidenceScore: 75,
};

function response(node: Node, nextNode: Node | null = null): DecisionResponse {
  return { node, nextNode, route: null, diagnosis: null, complete: false, patientContext: {} } as DecisionResponse;
}

beforeEach(() => {
  window.history.replaceState(null, "", "/assessment");
  vi.clearAllMocks();
  vi.mocked(loadSnapshot).mockResolvedValue(null);
  vi.mocked(saveSnapshot).mockResolvedValue(undefined);
  vi.mocked(deleteSnapshot).mockResolvedValue(undefined);
  vi.mocked(decision).mockImplementation(async (request: DecisionRequest) => {
    if (!request.nodeId) return response(pickerNode);
    if (request.nodeId === "0110") return response(pickerNode, profileNode);
    if (request.nodeId === "0200_shoulder") return response(profileNode, movementNode);
    if (request.nodeId === "3000") return response(movementNode, screeningNode);
    if (request.nodeId === "100") return response(screeningNode, warningDiagnosis);
    return response(movementNode, movementNode);
  });
});

describe("shoulder English and Urdu display copy", () => {
  test("switches language without controller calls and keeps Urdu and answers through Back", async () => {
    render(<Assessment userId="test-user" onSaved={vi.fn()} />);
    await screen.findByRole("heading", { name: "Where does your shoulder hurt?" });
    fireEvent.click(screen.getByRole("button", { name: "Outer shoulder or side of upper arm" }));
    await screen.findByRole("heading", { name: "Your Shoulder Symptoms" });
    fireEvent.click(screen.getByRole("radio", { name: "Stiff; hard to lift or turn" }));
    const populatedDecisionCount = vi.mocked(decision).mock.calls.length;
    const populatedSaveCount = vi.mocked(saveSnapshot).mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "اردو" }));
    expect(screen.getByRole("main")).toHaveAttribute("lang", "ur");
    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("radio", { name: "کندھا اکڑا ہوا ہے؛ بازو اٹھانا یا گھمانا مشکل ہے" })).toHaveAttribute("aria-checked", "true");
    expect(vi.mocked(decision)).toHaveBeenCalledTimes(populatedDecisionCount);
    expect(vi.mocked(saveSnapshot)).toHaveBeenCalledTimes(populatedSaveCount);
    fireEvent.click(screen.getByRole("button", { name: "جاری رکھیں" }));

    const image = await screen.findByRole("img", { name: "بازو کو خود اور مدد سے اوپر اٹھانے کی جانچ" });
    expect(image).toHaveAttribute("src", "/assets/shoulder/assisted-overhead-check.jpg");
    fireEvent.click(screen.getByRole("button", { name: "واپس" }));
    await screen.findByRole("heading", { name: "آپ کے کندھے کی علامات" });
    expect(screen.getByRole("main")).toHaveAttribute("lang", "ur");
    expect(screen.getByRole("radio", { name: "کندھا اکڑا ہوا ہے؛ بازو اٹھانا یا گھمانا مشکل ہے" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("button", { name: "جاری رکھیں" }));
    await screen.findByRole("img", { name: "بازو کو خود اور مدد سے اوپر اٹھانے کی جانچ" });

    const profileRequests = vi.mocked(decision).mock.calls.map(([request]) => request).filter((request) => request.nodeId === "0200_shoulder");
    expect(profileRequests).toHaveLength(2);
    expect(profileRequests[0]).toEqual(profileRequests[1]);
    expect(profileRequests[0]).toEqual(expect.objectContaining({ profile: { mainFeeling: "stiff" } }));

    fireEvent.click(screen.getByRole("button", { name: "دونوں طریقوں میں بازو سر سے اوپر جانے سے پہلے رک جاتا ہے اور اکڑا یا رکا ہوا لگتا ہے" }));
    await screen.findByRole("heading", { name: "فوری حفاظتی جانچ" });
    fireEvent.click(screen.getByRole("checkbox", { name: /بخار/ }));
    fireEvent.click(screen.getByRole("button", { name: "جاری رکھیں" }));
    const protectedWarning = " Do not try shoulder exercises until a doctor says it is safe.";
    const protectedSpan = await screen.findByText((text) => text.trim() === protectedWarning.trim());
    expect(protectedSpan).toHaveAttribute("lang", "en");
    const warningRequest = vi.mocked(decision).mock.calls.map(([request]) => request).find((request) => request.nodeId === "100");
    expect(warningRequest?.selectedRedFlags).toEqual(["rf_infection"]);
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByText(warningDiagnosis.type === "diagnosis" ? warningDiagnosis.primaryDiagnosis : "")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "اردو" }));
    const restoredProtectedSpan = screen.getByText((text) => text.trim() === protectedWarning.trim());
    expect(restoredProtectedSpan.textContent).toBe(protectedWarning);
    expect(exercisePlan).not.toHaveBeenCalled();
  });

  test("does not localize the shared body picker or protected treatment text", () => {
    const sharedPicker: Node = { id: "0100", type: "body_map", title: "Choose a body area", patientText: "Tap your pain area.", media: { asset: "assets/body.svg" }, saveTo: "region", hotspots: [{ value: "shoulder", label: "Shoulder", svgRegionId: "region_shoulder", nextNodeId: "0200" }] };
    expect(localizeShoulderNode(sharedPicker, "ur")).toBe(sharedPicker);

    const treatmentResult: Node = { id: "4810_high", type: "diagnosis", title: "Frozen Shoulder: Painful Stage", patientTitle: "Frozen Shoulder: Painful Stage", primaryDiagnosis: "Start with gentle, comfortable movement while your shoulder is painful.", nextSteps: ["Try a warm shower, gentle arm swings, and assisted movement within comfort. Do not force a stretch."], clinicalName: "Conservative Home Program - Adhesive Capsulitis", differentials: [], confidenceScore: 75 };
    const localized = localizeShoulderNode(treatmentResult, "ur");
    expect(localized.type).toBe("diagnosis");
    if (localized.type === "diagnosis") {
      expect(localized.primaryDiagnosis).toBe(treatmentResult.primaryDiagnosis);
      expect(localized.nextSteps).toEqual(treatmentResult.nextSteps);
      expect(localized.patientTitle).toBe("فریزَن شولڈر: درد والا مرحلہ");
    }
    expect(mixedDiagnosisParts("999", "ur", warningDiagnosis.type === "diagnosis" ? warningDiagnosis.primaryDiagnosis : "")?.raw).toBe(" Do not try shoulder exercises until a doctor says it is safe.");
    expect(mixedDiagnosisParts("999", "ur", "changed API text")?.raw).toBeUndefined();
    expect(isRawEnglishDiagnosisText("4810_high", "primaryDiagnosis")).toBe(true);
  });

  test("keeps the diagnosis sent to the plan service unchanged after a language switch", async () => {
    vi.mocked(decision).mockImplementation(async (request: DecisionRequest) => {
      if (!request.nodeId) return response(pickerNode);
      if (request.nodeId === "0110") return response(pickerNode, profileNode);
      if (request.nodeId === "0200_shoulder") return response(profileNode, planDiagnosis);
      return response(planDiagnosis, planDiagnosis);
    });
    vi.mocked(exercisePlan).mockRejectedValue(new Error("test response"));
    render(<Assessment userId="test-user" onSaved={vi.fn()} />);
    await screen.findByRole("heading", { name: "Where does your shoulder hurt?" });
    fireEvent.click(screen.getByRole("button", { name: "Outer shoulder or side of upper arm" }));
    await screen.findByRole("heading", { name: "Your Shoulder Symptoms" });
    fireEvent.click(screen.getByRole("radio", { name: "Stiff; hard to lift or turn" }));
    fireEvent.click(screen.getByRole("button", { name: "اردو" }));
    expect(exercisePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "جاری رکھیں" }));
    await screen.findByRole("heading", { name: "فریزَن شولڈر: درد والا مرحلہ" });
    fireEvent.click(screen.getByRole("button", { name: "بحالی کا منصوبہ بنائیں" }));
    await screen.findByText("تجاویز نہیں مل سکیں۔ دوبارہ کوشش کریں۔");
    expect(vi.mocked(exercisePlan)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(exercisePlan).mock.calls[0]?.[0].diagnosis).toEqual(planDiagnosis);
  });
});

test.each([
  { flag: 'W100', next: 'W3500', outcome: 'W999', flagText: /زور سے گرنے/, movement: 'آج ہی فوری طبی مدد لیں' },
  { flag: 'E100', next: 'E3000', outcome: 'E999', flagText: /حال ہی میں گرنے/, movement: 'آج ہی فوری طبی مدد لیں' },
  { flag: 'N100', next: 'N300', outcome: 'N999', flagText: /بڑے گرنے/, movement: 'ابھی ہنگامی مدد حاصل کریں' },
])('retains $flag answers in Urdu and shows translated follow-up', async ({ flag, next, outcome, flagText, movement }) => {
  const trees = [wrist1, wrist3, elbow1, elbow3, neck1, neck3] as unknown as { nodes: Record<string, Node> }[];
  const find = (id: string) => trees.map((tree) => tree.nodes[id]).find(Boolean) as Node;
  const screening = find(flag);
  const followUp = find(next);
  const emergency = find(outcome);
  vi.mocked(decision).mockImplementation(async (request: DecisionRequest) => {
    if (!request.nodeId) return response(screening);
    if (request.nodeId === flag) return response(screening, emergency);
    return response(followUp, emergency);
  });
  render(<Assessment userId="test-user" onSaved={vi.fn()} />);
  await screen.findByRole('button', { name: 'اردو' });
  fireEvent.click(screen.getByRole('button', { name: 'اردو' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: flagText }));
  fireEvent.click(screen.getByRole('button', { name: 'جاری رکھیں' }));
  await screen.findByRole('heading', { name: movement });
  expect(vi.mocked(decision).mock.calls.find(([request]) => request.nodeId === flag)?.[0].selectedRedFlags).toEqual([`${flag[0]}101`]);
});
