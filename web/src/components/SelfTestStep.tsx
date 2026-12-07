import type { SelfTestNode } from "../types";
import { Movement } from "../features/assessment/Movement";
import { AssessmentButton } from "../features/assessment/AssessmentButton";

type Props = {
  node: SelfTestNode;
  disabled: boolean;
  onSelect: (value: string) => void;
};
/** Legacy standalone entry point uses the same active-node illustration policy. */
export function SelfTestStep({ node, disabled, onSelect }: Props) {
  return (
    <div className="section">
      <h1 className="title">{node.title}</h1>
      <p className="label question-label">{node.questionText}</p>
      {node.patientText && <p className="body">{node.patientText}</p>}
      {node.safetyCue && <p className="body">{node.safetyCue}</p>}
      <Movement
        alt={node.media?.alt ?? "Follow the movement instructions above."}
      />
      {node.options.map((option) => (
        <AssessmentButton
          key={option.value}
          disabled={disabled}
          onClick={() => onSelect(option.value)}
        >
          {option.label}
        </AssessmentButton>
      ))}
    </div>
  );
}
