import { movementImages } from "./illustrations";
export function Movement({ alt }: { alt: string }) {
  const image = movementImages.get(alt);
  return image ? (
    <div className="movement motion-option">
      <img src={image} alt={alt} />
    </div>
  ) : null;
}
