import { RadioGroup } from "../RadioGroup";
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
    view: "front" | "back";
    region: string;
    side?: "left" | "right";
  }>();
  const options = node.hotspots.filter((option) => option.enabled !== false);
  const upperBack = options.find((option) => option.value === "upper_back");
  const views = upperBack ? (["front", "back"] as const) : (["front"] as const);
  function sideLabel(region: string, side?: "left" | "right") {
    if (!side) return "";
    if (!ur) return side === "left" ? "Left " : "Right ";
    if (region === "shoulder") return side === "left" ? "بایاں " : "دایاں ";
    return side === "left" ? "بائیں " : "دائیں ";
  }
  const label = options.find(
    (option) => option.value === selected?.region,
  )?.label;
  return (
    <div className="region-picker">
      <RadioGroup className="figure-toggle" label={ur ? "جسم کی شکل" : "Body figure"}>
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
      </RadioGroup>
      <RadioGroup className="body-map-views" label={ur ? "درد کی جگہ" : "Pain location"} required>
        {views.map(view => (
          <figure key={view}>
            <BodyFigure
              sex={sex}
              view={view}
              selected={selected}
              enabled={options.map(option => option.value)}
              disabled={disabled}
              markerLabel={(region, side) => {
                const name = options.find(option => option.value === region)?.label ?? region;
                const location = sideLabel(region, side) + name;
                if (region === "upper_back") return location;
                const suffix = view === "front" ? "" : ur ? "، پیچھے سے" : ", back view";
                return (ur ? location : location.toLowerCase()) + suffix;
              }}
              onSelect={(region, side) => setSelected({ region, side, view })}
            />
            <figcaption>{view === "front" ? (ur ? "سامنے" : "Front") : (ur ? "پیچھے" : "Back")}</figcaption>
          </figure>
        ))}
      </RadioGroup>
      <div className="body-map-instructions">
        <p aria-live="polite">
          {label && selected
            ? sideLabel(selected.region, selected.side) + label + (ur ? " منتخب ہے۔" : " selected.")
            : ur ? "تصویر پر درد کی جگہ کا دائرہ چنیں۔" : "Select a circle where it hurts."}
        </p>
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
