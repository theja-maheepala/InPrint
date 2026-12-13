export const display = (v: unknown) =>
  v === null || v === undefined
    ? "—"
    : typeof v === "boolean"
      ? v
        ? "Yes"
        : "No"
      : String(v).match(/^\d{4}-\d\d-\d\dT/)
        ? String(v).slice(0, 10)
        : String(v);
export const label = (key: string) =>
  key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

export function selectionNames(
  value: unknown,
  options: { value: string; label: string }[],
) {
  try {
    const values = Array.isArray(value)
      ? value
      : JSON.parse(String(value || "[]"));
    return Array.isArray(values)
      ? values
          .map(
            (v) =>
              options.find((o) => o.value === String(v))?.label || String(v),
          )
          .join(", ") || "None"
      : "None";
  } catch {
    return "None";
  }
}

export function dateTimeInput(value: unknown) {
  const text = String(value || "");
  if (!text) return "";
  if (!/(Z|[+-]\d\d:\d\d)$/.test(text)) return text.slice(0, 16);
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Colombo",
  }).formatToParts(new Date(text));
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}
