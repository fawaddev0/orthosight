import { useLocale } from "../../../locale";
import { useState, type ReactNode } from "react";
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
  actions?: (action: ReactNode) => ReactNode;
  onSelect: (
    value: string,
    sex: "male" | "female",
    side?: "left" | "right",
  ) => void;
};
export function RegionPicker({ node, disabled, onSelect, actions = (action) => action }: Props) {
  const { locale } = useLocale();
  const ur = locale === "ur";
  const [sex, setSex] = useState<"male" | "female">("male");
  const [selected, setSelected] = useState<{
    region: string;
    side?: "left" | "right";
  }>();
  const options = node.hotspots.filter((option) => option.enabled !== false);
  const upperBack = options.find((option) => option.value === "upper_back");
  const views = upperBack ? (["front", "back"] as const) : (["front"] as const);
  const label = options.find(
    (option) => option.value === selected?.region,
  )?.label;
  return (
    <div className="region-picker">
      <div className="figure-toggle" role="radiogroup" aria-label={ur ? "جسم کی شکل" : "Body figure"}>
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
            {item === "male" ? (ur ? "مرد" : "Male") : (ur ? "عورت" : "Female")}
          </button>
        ))}
      </div>
      <div className="body-map-views">
        {views.map((view) => (
          <BodyFigure
            key={view}
            sex={sex}
            view={view}
            selected={selected}
            enabled={options.map((option) => option.value)}
            disabled={disabled}
            onSelect={(region, side) => setSelected({ region, side })}
          />
        ))}
      </div>
      <div className="body-map-instructions">
        <p aria-live="polite">
          {label && selected
            ? ur ? `${selected.side ? (selected.side === "left" ? "بایاں " : "دایاں ") : ""}${label} منتخب ہے۔` : `${selected.side ? `${selected.side === "left" ? "Left" : "Right"} ` : ""}${label} selected.`
            : ur ? "جہاں درد ہے وہاں دائرہ چنیں۔" : "Tap a circle where it hurts."}
        </p>
        {upperBack && (
          <button
            type="button"
            className="upper-back-choice"
            aria-pressed={selected?.region === upperBack.value}
            disabled={disabled}
            onClick={() => setSelected({ region: upperBack.value })}
          >
            {upperBack.label}
          </button>
        )}
      </div>
      {actions(<button
        className="assessment-button primary picker-continue"
        disabled={disabled || !selected}
        onClick={() => {
          if (selected) onSelect(selected.region, sex, selected.side);
        }}
      >
        <span>{ur ? "جاری رکھیں" : "Continue"}</span><svg className="continue-arrow" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>)}
    </div>
  );
}
