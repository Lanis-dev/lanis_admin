import type { Analytics } from "./api";

export type TrendMetric =
  "logins" | "active_users" | "new_users" | "active_schools";
export function trendRows(analytics: Analytics) {
  const growth = new Map(analytics.growth.map((row) => [row.day, row]));
  const logins = new Map(
    analytics.login_series.map((row) => [row.day, row.logins]),
  );
  // Login series supplies zero-activity dates omitted by growth queries.
  return [...new Set([...growth.keys(), ...logins.keys()])]
    .sort()
    .map((day) => ({
      day,
      new_users: 0,
      active_users: 0,
      active_schools: 0,
      ...growth.get(day),
      logins: logins.get(day) ?? growth.get(day)?.logins ?? 0,
    }));
}
export function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const text = String(value ?? "");
    // Spreadsheet applications must treat user-controlled names as text.
    return `"${(/^[=+@\-\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`;
  };
  return (
    "\uFEFF" +
    [keys, ...rows.map((row) => keys.map((key) => row[key]))]
      .map((row) => row.map(escape).join(","))
      .join("\r\n")
  );
}
export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  const url = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
