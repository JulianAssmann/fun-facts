/** Accept the local grouping and decimal marks, plus simple decimals typed on a foreign keyboard. */
export function parseAnswer(text: string, locale = "de"): number | null {
  const raw = text.trim().replace(/(\d)[\s'’](?=\d{3}(?:\D|$))/g, "$1");
  const parts = new Intl.NumberFormat(locale).formatToParts(1234.5);
  const group = parts.find((p) => p.type === "group")?.value ?? "";
  const decimal = parts.find((p) => p.type === "decimal")?.value ?? ".";
  let value = raw;
  const mark = raw.match(/[.,]/)?.[0];
  if (mark) {
    const grouped = raw.replace(/^-/, "").split(mark);
    const thousands =
      grouped[0] !== "0" &&
      /^[1-9]\d{0,2}$/.test(grouped[0]!) &&
      grouped
        .slice(1)
        .every((part, i) => (i === grouped.length - 2 ? /^\d{3}([.,]\d{1,3})?$/.test(part) : /^\d{3}$/.test(part)));
    if (thousands && (mark === group || grouped.length > 2)) value = raw.replaceAll(mark, "");
    else if (raw.includes(decimal) && mark !== decimal && raw.includes(group)) return null;
  }
  value = value.replace(",", ".");
  return /^-?\d+(\.\d{1,3})?$/.test(value) ? Number(value) : null;
}
