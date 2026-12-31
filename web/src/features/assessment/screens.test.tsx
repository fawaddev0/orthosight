import { fireEvent, render, screen, within } from "@testing-library/react";
import { test, expect, vi } from "vitest";
import type { Node, Plan } from "../../api/contracts";
import { NodeScreen } from "./NodeScreen";
import { AssessmentButton } from "./AssessmentButton";
import { upperBackPhysioSignOff } from "./upper-back-copy";
import { emptyDraft } from "../../storage/repository";
import type { Draft } from "../../storage/repository";
import type { Button } from "./NodeScreen";
import layer0 from "../../../../data/layer0.json";
import upper3 from "../../../../data/upper-back/upper_back_layer3.json";
import upper4 from "../../../../data/upper-back/upper_back_layer4.json";
const button: Button = (
  label,
  click,
  selected,
  disabled,
  role,
  primary,
  back,
) => (
  <AssessmentButton
    onClick={click}
    selected={selected}
    disabled={disabled}
    role={role}
    primary={primary}
    back={back}
  >
    {label}
  </AssessmentButton>
);
function setup(
  node: Node,
  draft: Draft = emptyDraft(),
  plan: Plan | null = null,
) {
  const submit = vi.fn(),
    setDraft = vi.fn();
  const props = {
    node,
    draft,
    plan,
    busy: false,
    error: null,
    hasHistory: true,
    setDraft,
    submit,
    restart: vi.fn(),
    back: vi.fn(),
    loadPlan: vi.fn(),
    button,
  };
  return {
    ...render(<NodeScreen {...props} />),
    submit,
    setDraft,
    props,
  };
}
const profile: Extract<
  Node,
  {
    type: "patient_profile";
  }
> = {
  id: "0200",
  type: "patient_profile",
  title: "About You",
  nextNodeId: "0210",
  fields: [
    {
      key: "sex",
      label: "Sex",
      required: true,
      inputType: "single_select",
      options: [
        {
          value: "male",
          label: "Male",
        },
        {
          value: "female",
          label: "Female",
        },
      ],
    },
    {
      key: "affectedSide",
      label: "Which side?",
      required: true,
      inputType: "single_select",
      options: [
        {
          value: "left",
          label: "Left",
        },
        {
          value: "right",
          label: "Right",
        },
        {
          value: "both",
          label: "Both sides",
        },
      ],
    },
    {
      key: "dominantHand",
      label: "Dominant hand",
      required: false,
      inputType: "single_select",
      options: [
        {
          value: "left",
          label: "Left handed",
        },
        {
          value: "one_of_them",
          label: "One of them",
        },
      ],
    },
  ],
};
test("valid picker profile is hidden but included in submission; invalid carry-forward remains visible", () => {
  const draft = {
    ...emptyDraft(),
    profile: {
      sex: "female",
      affectedSide: "left",
    },
    bodyMapProfile: true,
  };
  const { submit, rerender, props } = setup(profile, draft);
  expect(screen.queryByText("Which side? *")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("radio", {
      name: "One of them",
    }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Continue",
    }),
  );
  expect(submit).toHaveBeenCalledWith({
    profile: draft.profile,
  });
  rerender(
    <NodeScreen
      {...props}
      draft={{
        ...draft,
        profile: {
          sex: "invalid",
          affectedSide: "both",
        },
      }}
    />,
  );
  expect(screen.getByText("Sex *")).toBeInTheDocument();
});
test("profile without picker retains both sides and blocks incomplete required fields", () => {
  const { setDraft } = setup(profile);
  expect(
    screen.getByRole("button", {
      name: "Continue",
    }),
  ).toBeDisabled();
  fireEvent.click(
    screen.getByRole("radio", {
      name: "Both sides",
    }),
  );
  expect(setDraft).toHaveBeenCalledWith(
    expect.objectContaining({
      profile: {
        affectedSide: "both",
      },
    }),
  );
});
test("screening shows instructions above options and offers None of these", () => {
  const node: Node = {
    id: "E100",
    type: "screening",
    title: "Safety",
    patientText: "Hidden text",
    redFlags: [
      {
        id: "E101",
        text: "Severe injury",
        nextNodeId: "E999",
      },
    ],
    defaultNextNodeId: "E150",
  };
  const { submit, setDraft, props, rerender } = setup(node);
  const next = screen.getByRole("button", { name: "Continue" });
  const none = screen.getByRole("checkbox", { name: "None of these" });
  const warning = screen.getByRole("checkbox", { name: "Severe injury" });
  expect(screen.getByText("Hidden text").compareDocumentPosition(warning) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(warning.compareDocumentPosition(none) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(next).toBeDisabled();
  fireEvent.click(none);
  expect(submit).not.toHaveBeenCalled();
  expect(setDraft).toHaveBeenCalledWith(expect.objectContaining({ noWarnings: true, flags: [] }));
  rerender(<NodeScreen {...props} draft={{ ...emptyDraft(), noWarnings: true }} />);
  expect(next).toBeEnabled();
  fireEvent.click(warning);
  expect(setDraft).toHaveBeenLastCalledWith(expect.objectContaining({ noWarnings: false, flags: ["E101"] }));
  rerender(<NodeScreen {...props} draft={{ ...emptyDraft(), flags: ["E101"] }} />);
  fireEvent.click(none);
  expect(setDraft).toHaveBeenLastCalledWith(expect.objectContaining({ noWarnings: true, flags: [] }));
  rerender(<NodeScreen {...props} draft={{ ...emptyDraft(), noWarnings: true }} />);
  fireEvent.click(next);
  expect(submit).toHaveBeenCalledWith({
    selectedRedFlags: [],
  });
});
test("self-test orders instruction, safety, correct image then options, without visible alt caption", () => {
  const alt = "Person gently pressing the inner elbow and resisting a wrist curl with the opposite hand";
  setup({
    id: "E3500",
    type: "self_test",
    title: "Nerve check",
    questionText: "Try gently",
    patientText: "Step one\nStep two",
    safetyCue: "Stop for pain",
    media: {
      asset: "wrong-path.svg",
      alt,
    },
    options: [
      {
        value: "1",
        label: "No symptoms",
        nextNodeId: "E3710",
      },
    ],
  });
  const section = screen.getByRole("region");
  expect(section.textContent).toContain(
    "Try gentlyStep one\nStep twoNo symptoms",
  );
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    "/assets/elbow/inner-elbow-wrist-curl.jpg",
  );
  expect(screen.queryByText(alt)).not.toBeInTheDocument();
});
test("explicit questionnaire ID overrides numeric fallback and requires every answer", () => {
  const node: Node = {
    id: "3000",
    type: "questionnaire_eval",
    title: "Score",
    questionnaireId: "QuickDASH",
  };
  const { rerender, props, submit } = setup(node);
  expect(screen.getAllByRole("group")).toHaveLength(11);
  expect(
    screen.getByRole("button", {
      name: "Continue",
    }),
  ).toBeDisabled();
  const ratings = Object.fromEntries(
    Array.from(
      {
        length: 11,
      },
      (_, i) => [i + 1, i === 0 ? 5 : 1],
    ),
  );
  rerender(
    <NodeScreen
      {...props}
      draft={{
        ...emptyDraft(),
        ratings,
      }}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: "Continue",
    }),
  );
  expect(submit).toHaveBeenCalledWith({
    quickdashAnswers: ratings,
  });
});
test("FABQ arm wording, endpoints and fallback only when ID absent", () => {
  const { setDraft } = setup({
    id: "2400",
    type: "questionnaire_eval",
    title: "Score",
  });
  expect(screen.getAllByRole("group")).toHaveLength(16);
  expect(screen.getAllByRole("radio")).toHaveLength(112);
  expect(screen.getAllByRole("radio", { name: "0 — Completely disagree" })).toHaveLength(16);
  expect(screen.getAllByRole("radio", { name: "3 — Unsure" })).toHaveLength(16);
  expect(screen.getAllByRole("radio", { name: "6 — Completely agree" })).toHaveLength(16);
  fireEvent.click(screen.getAllByRole("radio", { name: "3 — Unsure" })[0]!);
  expect(setDraft).toHaveBeenCalledWith(expect.objectContaining({ ratings: { 1: 3 } }));
});
test.each([["4810", true], ["E4810", true], ["4910", false], ["W4810", false]] as const)(
  "result %s shows a rehabilitation action only when eligible", (id, eligible) => {
    setup({ id, type: "diagnosis", title: "Result", primaryDiagnosis: "Likely condition", clinicalName: eligible ? "Conservative Home Program - Condition" : "Specialist Referral", differentials: [], confidenceScore: 1 });
    expect(screen.queryByRole("button", { name: "Generate rehabilitation plan" }) !== null).toBe(eligible);
  },
);
test("handoff offers Continue Assessment and no recommendation; router without options stays explicit", () => {
  const { rerender, props, submit } = setup({
    id: "4810",
    type: "diagnosis",
    title: "Result",
    primaryDiagnosis: "Condition",
    differentials: [],
    confidenceScore: 1,
    handoff: {
      nextLayer: "4",
      nextNodeId: "4300",
    },
  });
  fireEvent.click(
    screen.getByRole("button", {
      name: "Continue",
    }),
  );
  expect(submit).toHaveBeenCalledWith({});
  expect(
    screen.queryByRole("button", {
      name: "Generate rehabilitation plan",
    }),
  ).not.toBeInTheDocument();
  rerender(
    <NodeScreen
      {...props}
      node={{
        id: "0820",
        type: "router",
        title: "Route",
        rules: [],
      }}
    />,
  );
  expect(
    screen.getByText("This step is unavailable. Please restart."),
  ).toBeInTheDocument();
});
test.each([
  { source: layer0.nodes["0200_upper_back"], key: "healthHistory" },
  { source: upper3.nodes.UB300, key: "triggerPointFeatures" },
  { source: upper3.nodes.UB300, key: "posturalFeatures" },
  { source: upper4.nodes.UB400, key: "wingingClues" },
])("$key keeps none exclusive and blocks contradictory saved answers", ({ source, key }) => {
  const node = source as unknown as Extract<Node, { type: "patient_profile" }>;
  const field = node.fields.find(item => item.key === key)!;
  const clinical = field.options.find(option => option.value !== "none")!;
  const none = field.options.find(option => option.value === "none")!;
  const draft = {
    ...emptyDraft(),
    profile: Object.fromEntries(node.fields.map(item => [
      item.key, item.inputType === "multi_select" ? ["none"] : item.options[0]!.value,
    ])),
  };
  const { props, rerender, setDraft, submit } = setup(node, draft);
  const group = within(screen.getByRole("group", { name: field.label }));
  const clinicalChoice = group.getByRole("checkbox", { name: clinical.label });
  const noneChoice = group.getByRole("checkbox", { name: none.label });
  const next = screen.getByRole("button", { name: "Continue" });

  fireEvent.click(clinicalChoice);
  const clinicalDraft = { ...draft, profile: { ...draft.profile, [key]: [clinical.value] } };
  expect(setDraft).toHaveBeenLastCalledWith(clinicalDraft);
  rerender(<NodeScreen {...props} draft={clinicalDraft} />);
  fireEvent.click(noneChoice);
  expect(setDraft).toHaveBeenLastCalledWith(draft);
  rerender(<NodeScreen {...props} draft={draft} />);
  fireEvent.click(next);
  expect(submit).toHaveBeenLastCalledWith({ profile: draft.profile });

  submit.mockClear();
  const contradictory = { ...draft, profile: { ...draft.profile, [key]: ["none", clinical.value] } };
  rerender(<NodeScreen {...props} draft={contradictory} />);
  expect(screen.getByText("Choose the none option on its own.")).toBeInTheDocument();
  expect(next).toBeDisabled();
  fireEvent.click(next);
  expect(submit).not.toHaveBeenCalled();
});

test("upper-back referrals show clinical guidance and offer precautions", () => {
  const { props, rerender } = setup({
    id: "UB460",
    type: "diagnosis",
    title: "Have your shoulder blade checked",
    primaryDiagnosis: "Book a prompt exam.",
    differentials: [],
    confidenceScore: 70,
    nextSteps: ["Avoid wall push-up tests."],
    contextUpdates: { conditionKey: "scapular_winging_referral", referralRequired: true },
  });
  expect(screen.getByText(/Avoid wall push-up tests/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View precautions" }));
  expect(props.loadPlan).toHaveBeenCalledOnce();
  rerender(<NodeScreen {...props} plan={{
    exercises: [],
    precautions: ["Get a clinician exam before starting exercises."],
    instructions: [upperBackPhysioSignOff.en],
  }} />);
  expect(screen.getByRole("heading", { name: "Precautions" })).toBeInTheDocument();
  expect(screen.getByText(upperBackPhysioSignOff.en)).toBeInTheDocument();
  expect(screen.queryByText("Exercise recommendations")).not.toBeInTheDocument();
  rerender(<NodeScreen {...props} locale="ur" plan={{
    exercises: [],
    precautions: ["Get a clinician exam before starting exercises."],
    instructions: [upperBackPhysioSignOff.en],
  }} />);
  expect(screen.getByRole("heading", { name: "احتیاطیں" })).toHaveAttribute("lang", "ur");
  expect(screen.getByText(upperBackPhysioSignOff.ur)).toHaveAttribute("dir", "rtl");
  expect(screen.getByText("Get a clinician exam before starting exercises.")).toBeInTheDocument();
});
test("recommendations preserve insufficient-evidence wording and dose formatting", () => {
  const node: Node = {
    id: "4810",
    type: "diagnosis",
    title: "Result",
    primaryDiagnosis: "Condition",
    clinicalName: "Conservative Home Program - Condition",
    differentials: [],
    confidenceScore: 1,
  };
  setup(node, emptyDraft(), {
    exercises: [], precautions: [], instructions: [],
  });
  expect(
    screen.getByText(
      "There is not enough evidence to recommend exercises at this time.",
    ),
  ).toBeInTheDocument();
});

test("selecting neck clears a previously selected side", () => {
  const node: Extract<Node, { type: "body_map" }> = {
    id: "0100", type: "body_map", title: "Where does it hurt?",
    media: { asset: "body.svg", views: ["front"] }, saveTo: "primaryRegion",
    hotspots: [{ value: "neck", label: "Neck", svgRegionId: "region_neck", enabled: true, nextNodeId: "0140" }],
  };
  const draft = { ...emptyDraft(), profile: { sex: "female", affectedSide: "left" }, bodyMapProfile: true };
  const { setDraft, submit } = setup(node, draft);
  fireEvent.click(screen.getByRole("radio", { name: "neck" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(setDraft).toHaveBeenCalledWith(expect.objectContaining({ profile: {}, bodyMapProfile: false }));
  expect(submit).toHaveBeenCalledWith({ value: "neck" });
});

test.each(["Male", "Female"])("selects upper back on the %s rear figure without an arm side", (sex) => {
  const node: Node = {
    id: "0100", type: "body_map", title: "Where does it hurt?",
    media: { asset: "body.svg", views: ["front", "back"] }, saveTo: "primaryRegion",
    hotspots: [{ value: "upper_back", label: "Upper Back", svgRegionId: "region_upper_back", enabled: true, nextNodeId: "0150" }],
  };
  const { submit, setDraft } = setup(node);
  fireEvent.click(screen.getByRole("radio", { name: sex }));
  const marker = screen.getByRole("radio", { name: "Upper Back" });
  expect(screen.getByText("Back", { selector: "figcaption" })).toBeVisible();
  expect(marker.closest("[role=radiogroup]")).toHaveAccessibleName("Pain location");
  fireEvent.keyDown(marker, { key: "Enter" });
  expect(marker).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(submit).toHaveBeenCalledWith({ value: "upper_back" });
  expect(setDraft).toHaveBeenCalledWith(expect.objectContaining({ profile: {}, bodyMapProfile: false }));
});
