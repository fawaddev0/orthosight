export function formatMovementInstructions(text: string): string {
  return /^\s*1\.\s/.test(text) ? text.replace(/\s+(?=\d+\.\s)/g, '\n') : text;
}
