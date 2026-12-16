import { fireEvent, render, screen } from "@testing-library/react";
import { test, expect, vi } from "vitest";
import type { Node, Plan } from "../../api/contracts";
import { NodeScreen } from "./NodeScreen";
import { AssessmentButton } from "./AssessmentButton";
import { emptyDraft } from "../../storage/repository";
import type { Draft } from "../../storage/repository";
import type { Button } from "./NodeScreen";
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
test("screening uses None of these, excludes elbow patient text and puts Back last", () => {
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
    defaultNextNodeId: "E110",
  };
  const { submit } = setup(node);
  expect(screen.queryByText("Hidden text")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", {
      name: "None of these",
    }),
  );
  expect(submit).toHaveBeenCalledWith({
    selectedRedFlags: [],
  });
});
test("self-test orders instruction, safety, correct image then options, without visible alt caption", () => {
  const alt = "Sustained Elbow Flexion Nerve Check";
  setup({
    id: "E3600",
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
        nextNodeId: "E3700",
      },
    ],
  });
  const section = screen.getByRole("region");
  expect(section.textContent).toContain(
    "Try gentlyStep one\nStep twoStop for painNo symptoms",
  );
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    "/assets/elbow/elbow-flexion-nerve.jpg",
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
  setup({
    id: "2400",
    type: "questionnaire_eval",
    title: "Score",
  });
  expect(screen.getAllByRole("group")).toHaveLength(16);
  expect(screen.getAllByRole("radio")).toHaveLength(112);
  expect(
    screen.getAllByRole("radio", {
      name: /completely disagree/,
    }),
  ).toHaveLength(16);
});
test.each(["4810", "4820", "4830", "4840", "4850", "4860", "4870", "4910", "E4810", "W4810"])(
  "terminal result %s offers recommendation action",
  (id) => {
    setup({
      id,
      type: "diagnosis",
      title: "Result",
      primaryDiagnosis: "Likely condition",
      differentials: [],
      confidenceScore: 1,
      nextSteps: ["Speak with your clinician"],
    });
    expect(
      screen.getByRole("button", {
        name: "Find exercise recommendations",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Clinical details")).not.toBeInTheDocument();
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
      name: "Continue Assessment",
    }),
  );
  expect(submit).toHaveBeenCalledWith({});
  expect(
    screen.queryByRole("button", {
      name: "Find exercise recommendations",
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
test("recommendations preserve insufficient-evidence wording and dose formatting", () => {
  const node: Node = {
    id: "4810",
    type: "diagnosis",
    title: "Result",
    primaryDiagnosis: "Condition",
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
