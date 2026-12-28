import { useLocale } from "../../../locale";
import { Fragment } from "react";
type Sex = "male" | "female";
type Side = "left" | "right";
type Region = "shoulder" | "elbow" | "wrist" | "neck" | "upper_back";
type Props = {
  sex: Sex;
  view: "front" | "back";
  selected?: {
    region: string;
    side?: Side;
  };
  enabled: string[];
  disabled: boolean;
  onSelect: (region: Region, side?: Side) => void;
};
const figures = {
  male: {
    front: {
      image: "/assets/body-map/male_front.jpg",
      width: 460,
      points: [
        [145, 210],
        [315, 210],
        [132, 315],
        [328, 315],
        [130, 400],
        [325, 400],
        [230, 165],
      ],
    },
    back: {
      image: "/assets/body-map/male_back.jpg",
      width: 382,
      points: [
        [116, 216],
        [276, 216],
        [99, 315],
        [300, 315],
        [99, 400],
        [296, 400],
        [191, 165],
        [191, 246],
      ],
    },
  },
  female: {
    front: {
      image: "/assets/body-map/female_front.jpg",
      width: 412,
      points: [
        [137, 208],
        [279, 208],
        [126, 310],
        [289, 310],
        [118, 400],
        [297, 400],
        [206, 165],
      ],
    },
    back: {
      image: "/assets/body-map/female_back.jpg",
      width: 378,
      points: [
        [112, 210],
        [266, 210],
        [104, 310],
        [274, 310],
        [100, 400],
        [278, 400],
        [189, 165],
        [189, 246],
      ],
    },
  },
} as const;
const regions: Region[] = [
  "shoulder",
  "shoulder",
  "elbow",
  "elbow",
  "wrist",
  "wrist",
  "neck",
  "upper_back",
];
export function BodyFigure({
  sex,
  view,
  selected,
  enabled,
  disabled,
  onSelect,
}: Props) {
  const { locale } = useLocale();
  const ur = locale === "ur";
  const regionNames: Record<string, string> = { shoulder: "کندھا", elbow: "کہنی", wrist: "کلائی", neck: "گردن", upper_back: "کمر کا اوپری حصہ" };
  const figure = figures[sex][view];
  return (
    <svg
      className="body-figure"
      role="radiogroup"
      width="100%"
      height={310}
      viewBox={`${(figure.width - 376) / 2} 0 376 475`}
      aria-label={ur ? `${sex === "male" ? "مرد" : "عورت"} کے جسم کا ${view === "front" ? "اگلا" : "پچھلا"} حصہ` : `${sex} body, ${view} view`}
    >
      <image
        key={`${sex}-${view}`}
        className="body-figure-image"
        href={figure.image}
        x={0}
        y={0}
        width={figure.width}
        height={768}
      />
      {figure.points.map(([x, y], index) => {
        const region = regions[index];
        if (!region || !enabled.includes(region)) return null;
        const side: Side | undefined = region === "neck" || region === "upper_back" ? undefined :
          (index % 2 === 0) === (view === "back") ? "left" : "right";
        const active = selected?.region === region && selected.side === side;
        return (
          <Fragment key={`${region}-${side}`}>
            <circle
              cx={x}
              cy={y}
              r={31}
              fill="transparent"
              role="radio"
              aria-checked={active}
              aria-disabled={disabled}
              tabIndex={disabled ? -1 : 0}
              aria-label={ur ? `${side ? (side === "left" ? "بایاں " : "دایاں ") : ""}${regionNames[region] ?? region}${active ? "، منتخب" : ""}` : `${side ? `${side} ` : ""}${region === "upper_back" ? "Upper Back" : region}${active ? ", selected" : ""}`}
              onClick={disabled ? undefined : () => onSelect(region, side)}
              onKeyDown={(event) => {
                if (!disabled && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  onSelect(region, side);
                }
              }}
            />
            <circle
              cx={x}
              cy={y}
              r={15}
              fill={active ? "var(--primary)" : "#ffffff"}
              fillOpacity={active ? 0.9 : 0.5}
              stroke="var(--primary-active)"
              strokeWidth={4}
              pointerEvents="none"
              aria-hidden="true"
            />
          </Fragment>
        );
      })}
    </svg>
  );
}
