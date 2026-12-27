import type { ShoulderLocale } from "./shoulder-copy";

export function shoulderMovementAlt(locale: ShoulderLocale, nodeId: string, rawAlt: string): string {
  if (locale !== "ur") return rawAlt;
  const labels: Record<string, string> = {
    "3000": "بازو کو خود اور مدد سے اوپر اٹھانے کی جانچ",
    "3100": "چھڑی کی مدد سے بازو باہر گھمانے کی جانچ",
    "3500": "بازو سینے کے پار لانے اور کندھے کا ابھار دبانے کی جانچ",
    "3510": "بازو باہر گھمانے کی مختصر جانچ",
  };
  return labels[nodeId] ?? rawAlt;
}
