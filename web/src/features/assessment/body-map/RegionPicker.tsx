import { useState } from "react";
import type { Node } from "../../../api/contracts";
import { BodyFigure } from "./BodyFigure";
type Props = {
  node: Extract<
    Node,
    {
      type: "body_map";
    }
  >;
  disabled: boolean;
  onSelect: (
    value: string,
    sex: "male" | "female",
    side: "left" | "right",
  ) => void;
};
export function RegionPicker({ node, disabled, onSelect }: Props) {
  const [sex, setSex] = useState<"male" | "female">("male");
  const [selected, setSelected] = useState<{
    region: string;
    side: "left" | "right";
  }>();
  const options = node.hotspots.filter((option) => option.enabled !== false);
  const label = options.find(
    (option) => option.value === selected?.region,
  )?.label;
  return (
    <div className="region-picker">
      <div className="figure-toggle" role="radiogroup" aria-label="Body figure">
        {(["male", "female"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={sex === item}
            disabled={disabled}
            className={sex === item ? "active" : ""}
            onClick={() => setSex(item)}
          >
            {item === "male" ? "Male" : "Female"}
          </button>
        ))}
      </div>
      <BodyFigure
        sex={sex}
        view="front"
        selected={selected}
        enabled={options.map((option) => option.value)}
        disabled={disabled}
        onSelect={(region, side) =>
          setSelected({
            region,
            side,
          })
        }
      />
      <p aria-live="polite">
        {label && selected
          ? `${selected.side === "left" ? "Left" : "Right"} ${label} selected.`
          : "Tap a circle where it hurts."}
      </p>
      <button
        className="assessment-button primary picker-continue"
        disabled={disabled || !selected}
        onClick={() => {
          if (selected) onSelect(selected.region, sex, selected.side);
        }}
      >
        Continue
      </button>
    </div>
  );
}
