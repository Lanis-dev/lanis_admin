import { test } from "node:test";
import assert from "node:assert/strict";
import { csv, trendRows } from "../src/analytics-data";
import type { Analytics } from "../src/api";

test("trend joins use every date and preserve zeros and login totals", () => {
  const data = {
    growth: [
      {
        day: "2026-10-19",
        logins: 3,
        new_users: 2,
        active_users: 2,
        active_schools: 1,
      },
    ],
    login_series: [
      { day: "2026-10-18", logins: 0 },
      { day: "2026-10-19", logins: 4 },
    ],
  } as Analytics;
  assert.deepEqual(trendRows(data), [
    {
      day: "2026-10-18",
      logins: 0,
      new_users: 0,
      active_users: 0,
      active_schools: 0,
    },
    {
      day: "2026-10-19",
      logins: 4,
      new_users: 2,
      active_users: 2,
      active_schools: 1,
    },
  ]);
});
test("trends retain the full requested range", () => {
  const data = {
    growth: [],
    login_series: Array.from({ length: 91 }, (_, i) => ({
      day: new Date(Date.UTC(2026, 6, i + 1)).toISOString().slice(0, 10),
      logins: i,
    })),
  } as unknown as Analytics;
  assert.equal(trendRows(data).length, 91);
  assert.equal(
    trendRows(data).reduce((sum, row) => sum + row.logins, 0),
    4095,
  );
});
test("CSV escapes names, Unicode and spreadsheet formulas", () => {
  assert.equal(
    csv([
      { module: 'Übung, "A"', launches: 0 },
      { module: '=HYPERLINK("bad")', launches: 1 },
    ]),
    '\uFEFF"module","launches"\r\n"Übung, ""A""","0"\r\n"\'=HYPERLINK(""bad"")","1"',
  );
  assert.equal(csv([]), "");
});
