import { movementImages } from "./illustrations";
export function Movement({ alt, displayAlt = alt }: { alt: string; displayAlt?: string }) {
  const image = movementImages.get(alt);
  return image ? (
    <div className="movement motion-option">
      <img src={image} alt={displayAlt} />
    </div>
  ) : null;
}
