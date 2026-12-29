type Sex = "male" | "female";
type Side = "left" | "right";
type Region = "shoulder" | "elbow" | "wrist" | "neck" | "upper_back";
type Props = {
  sex: Sex;
  view: "front" | "back";
  markerLabel: (region: Region, side?: Side) => string;
  selected?: {
    view: "front" | "back";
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
  markerLabel,
  disabled,
  onSelect,
}: Props) {
  const figure = figures[sex][view];
  const cropLeft = (figure.width - 376) / 2;
  return (
    <div className="body-figure">
      <svg aria-hidden="true" width="100%" height="100%" viewBox={`${cropLeft} 0 376 475`}>
        <image
          key={`${sex}-${view}`}
          className="body-figure-image"
          href={figure.image}
          width={figure.width}
          height={768}
        />
      </svg>
      {figure.points.map(([x, y], index) => {
        const region = regions[index];
        if (!region || !enabled.includes(region)) return null;
        const side: Side | undefined = region === "neck" || region === "upper_back" ? undefined :
          (index % 2 === 0) === (view === "back") ? "left" : "right";
        const label = markerLabel(region, side);
        const active = selected?.view === view && selected.region === region && selected.side === side;
        return (
          <button
            key={`${region}-${side}`}
            type="button"
            className="hotspot"
            style={{ left: `${((x - cropLeft) / 376) * 100}%`, top: `${(y / 475) * 100}%` }}
            role="radio"
            aria-label={label}
            title={label}
            aria-checked={active}
            disabled={disabled}
            onClick={() => onSelect(region, side)}
            onKeyDown={event => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (!event.repeat) onSelect(region, side);
              }
            }}
          />
        );
      })}
    </div>
  );
}
