/** Reads "7,5", "7.5", "1.500" or "1 500" as a number, or returns null. */
export function parseAnswer(text: string): number | null {
  let value = text.trim().replace(/[\s'’]/g, "");
  if (/^-?\d{1,3}([.,]\d{3})+$/.test(value)) value = value.replace(/[.,]/g, "");
  value = value.replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : null;
}
