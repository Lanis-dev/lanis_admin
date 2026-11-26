import { useState } from "react";
import { trendRows, downloadCsv, type TrendMetric } from "./analytics-data";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock3,
  Layers3,
  RefreshCw,
  Users,
} from "lucide-react";
import { Analytics } from "./api";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function number(value: number | undefined) {
  return new Intl.NumberFormat("de-DE").format(value || 0);
}

function percentage(value: number | null) {
  return value === null
    ? "—"
    : `${value.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
}

function day(value: string) {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
  }).format(new Date(value));
}

const weekdays = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

function Heatmap({ analytics }: { analytics: Analytics }) {
  const [selected, setSelected] = useState<string>("");
  const cells = analytics.heatmap;
  const max = Math.max(...cells.map((cell) => cell.events), 1);
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock3 size={17} className="text-primary-600" />
              Aktivität · UTC
            </CardTitle>
          </div>
          <Badge variant="secondary">{analytics.range_days} Tage</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[650px]">
            <div className="mb-2 ml-9 grid grid-cols-12 gap-1 text-[10px] text-surface-400">
              {[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22].map((hour) => (
                <span key={hour}>{String(hour).padStart(2, "0")}</span>
              ))}
            </div>
            <div className="space-y-1">
              {weekdays.map((label, weekday) => (
                <div key={label} className="flex items-center gap-2">
                  <span className="w-7 text-right text-[10px] font-medium text-surface-500">
                    {label}
                  </span>
                  <div
                    className="grid flex-1 gap-1"
                    style={{
                      gridTemplateColumns: "repeat(24, minmax(0, 1fr))",
                    }}
                  >
                    {Array.from({ length: 24 }, (_, hour) => {
                      const cell = cells.find(
                        (item) =>
                          item.weekday === weekday && item.hour === hour,
                      );
                      const intensity = cell ? cell.events / max : 0;
                      return (
                        <div
                          key={`${weekday}-${hour}`}
                          onClick={() =>
                            setSelected(
                              `${label} ${hour}:00 UTC · ${number(cell?.events)} Aktivitäten · ${number(cell?.unique_users)} Konten`,
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelected(
                                `${label} ${hour}:00 UTC · ${number(cell?.events)} Aktivitäten · ${number(cell?.unique_users)} Konten`,
                              );
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          aria-label={`${label} ${hour}:00 UTC · ${number(cell?.events)} Aktivitäten · ${number(cell?.unique_users)} Konten`}
                          className="aspect-square min-w-3 rounded-[3px] bg-primary-600 transition hover:ring-2 hover:ring-primary-500 focus:ring-2 focus:ring-primary-500"
                          style={{
                            opacity: cell?.events
                              ? 0.25 + intensity * 0.75
                              : 0.2,
                          }}
                          title={`${label} ${String(hour).padStart(2, "0")}:00 · ${number(cell?.events)} Aktivitäten · ${number(cell?.unique_users)} Konten`}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-surface-400">
              <span>Weniger</span>
              {[0.25, 0.5, 0.75, 1].map((opacity) => (
                <span
                  key={opacity}
                  className="h-3 w-3 rounded-[3px] bg-primary-600"
                  style={{ opacity }}
                />
              ))}
              <span>Mehr</span>
            </div>
          </div>
        </div>
        {selected && (
          <p
            aria-live="polite"
            className="mt-3 text-xs text-surface-600 dark:text-surface-300"
          >
            {selected}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function GrowthChart({ analytics }: { analytics: Analytics }) {
  const [metric, setMetric] = useState<TrendMetric>("new_users");
  const [selected, setSelected] = useState("");
  const [table, setTable] = useState(false);
  const points = trendRows(analytics);
  const max = Math.max(...points.map((point) => point[metric]), 1);
  const labels = {
    logins: "Logins",
    active_users: "Aktive Konten / Tag",
    new_users: "Neue Konten",
    active_schools: "Aktive Schulen / Tag",
  };
  const current = points.find((point) => point.day === selected);
  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Verlauf · UTC</CardTitle>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTable(!table)}
            >
              {table ? "Diagramm" : "Tabelle"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadCsv(`lanis-trends-${analytics.range_days}d.csv`, points)
              }
            >
              CSV
            </Button>
          </div>
        </div>
        <Select
          aria-label="Metrik"
          value={metric}
          onChange={(e) => setMetric(e.target.value as TrendMetric)}
        >
          {Object.entries(labels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Select>
      </CardHeader>
      <CardContent>
        {table ? (
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-right text-xs">
              <thead className="sticky top-0 bg-white dark:bg-surface-900">
                <tr>
                  {["Datum", "Logins", "Aktiv", "Neu", "Schulen"].map(
                    (label) => (
                      <th key={label} className="p-2">
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {[...points].reverse().map((point) => (
                  <tr key={point.day} className="border-t">
                    <td className="p-2">{point.day}</td>
                    {(
                      [
                        "logins",
                        "active_users",
                        "new_users",
                        "active_schools",
                      ] as const
                    ).map((key) => (
                      <td key={key} className="p-2 font-mono">
                        {number(point[key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <div className="mb-2 flex justify-between text-xs text-surface-500">
              <span>{number(max)}</span>
              <span>{labels[metric]}</span>
            </div>
            <div
              className="flex h-48 items-end gap-px border-b"
              role="group"
              aria-label={labels[metric]}
            >
              {points.map((point) => (
                <button
                  key={point.day}
                  onFocus={() => setSelected(point.day)}
                  onMouseEnter={() => setSelected(point.day)}
                  onClick={() => setSelected(point.day)}
                  className="group flex h-full min-w-0 flex-1 items-end focus-visible:outline focus-visible:outline-primary-600"
                  aria-label={`${point.day}: ${point[metric]} ${labels[metric]}`}
                  title={`${point.day}: ${point[metric]}`}
                >
                  <span
                    className={`block w-full rounded-t-sm ${point.day === selected ? "bg-primary-700" : "bg-primary-500"}`}
                    style={{ height: `${(point[metric] / max) * 100}%` }}
                  />
                </button>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-xs text-surface-500">
              <span>{points[0]?.day}</span>
              <span>0</span>
              <span>{points.at(-1)?.day}</span>
            </div>
          </>
        )}
        <div aria-live="polite" className="mt-4 min-h-12 border-t pt-3 text-xs">
          {current ? (
            <>
              <strong>{current.day}</strong>
              <div className="mt-1 flex flex-wrap gap-3">
                {Object.entries(labels).map(([key, label]) => (
                  <span key={key}>
                    {label}:{" "}
                    <b className="font-mono">
                      {number(current[key as TrendMetric])}
                    </b>
                  </span>
                ))}
              </div>
            </>
          ) : (
            `${points.length} Tage · ${number(points.reduce((sum, point) => sum + point.logins, 0))} Logins`
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ModuleUsage({ analytics }: { analytics: Analytics }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"launches" | "unique_users">("launches");
  const modules = analytics.module_usage
    .filter((row) =>
      row.module.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    )
    .sort((a, b) => b[sort] - a[sort]);
  const total = analytics.module_usage.reduce(
    (sum, row) => sum + row.launches,
    0,
  );
  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Module</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadCsv("lanis-modules.csv", modules)}
          >
            CSV
          </Button>
        </div>
        <Input
          aria-label="Modul suchen"
          placeholder="Modul suchen …"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </CardHeader>
      <CardContent className="p-0">
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-white dark:bg-surface-900">
              <tr>
                <th className="p-3">Modul</th>
                <th className="p-3 text-right">
                  <button onClick={() => setSort("launches")}>
                    Starts {sort === "launches" ? "↓" : ""}
                  </button>
                </th>
                <th className="p-3 text-right">
                  <button onClick={() => setSort("unique_users")}>
                    Konten {sort === "unique_users" ? "↓" : ""}
                  </button>
                </th>
                <th className="p-3 text-right">Anteil</th>
              </tr>
            </thead>
            <tbody>
              {modules.map((row) => (
                <tr key={row.module} className="border-t">
                  <td className="p-3 font-medium">{row.module}</td>
                  <td className="p-3 text-right font-mono">
                    {number(row.launches)}
                  </td>
                  <td className="p-3 text-right font-mono">
                    {number(row.unique_users)}
                  </td>
                  <td className="p-3 text-right font-mono">
                    {percentage(total ? (row.launches / total) * 100 : 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!modules.length && (
            <p className="p-6 text-sm text-surface-500">Keine Module</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function metricLabel(metric: string) {
  return metric === "logins"
    ? "Anmeldungen"
    : metric === "active_users"
      ? "aktive Konten"
      : metric;
}

function Anomalies({ analytics }: { analytics: Analytics }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle size={17} className="text-amber-500" />
          Auffällige Tage
        </CardTitle>
      </CardHeader>
      <CardContent>
        {analytics.anomalies.length ? (
          <div className="space-y-2">
            {analytics.anomalies.map((item) => (
              <div
                key={`${item.day}-${item.metric}-${item.direction}`}
                className={`flex items-center gap-3 rounded-xl border p-3 ${item.direction === "spike" ? "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/20" : "border-sky-200 bg-sky-50/70 dark:border-sky-900 dark:bg-sky-950/20"}`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${item.direction === "spike" ? "bg-amber-200 text-amber-800 dark:bg-amber-900 dark:text-amber-200" : "bg-sky-200 text-sky-800 dark:bg-sky-900 dark:text-sky-200"}`}
                >
                  {item.direction === "spike" ? "↑" : "↓"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-surface-800 dark:text-surface-100">
                    {day(item.day)} ·{" "}
                    {item.direction === "spike"
                      ? "Ungewöhnlicher Anstieg"
                      : "Ungewöhnlicher Rückgang"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-surface-500">
                    {number(item.value)} {metricLabel(item.metric)} gegenüber{" "}
                    {item.baseline.toLocaleString("de-DE", {
                      maximumFractionDigits: 1,
                    })}{" "}
                    im Durchschnitt
                  </p>
                </div>
                <Badge
                  variant={item.severity === "high" ? "warning" : "secondary"}
                >
                  {item.severity === "high" ? "hoch" : "beobachten"}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex min-h-32 items-center justify-center text-center text-sm text-surface-500">
            Keine auffälligen Abweichungen im Zeitraum.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function NewUserJourney({ journey }: { journey: NonNullable<Analytics["new_user_journey"]> }) {
  const dates = [...journey.days].reverse();
  const totals = dates.reduce(
    (sum, row) => ({
      eligible: sum.eligible + row.eligible,
      returned: sum.returned + row.returned,
      opened: sum.opened + row.opened_module,
    }),
    { eligible: 0, returned: 0, opened: 0 },
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Neue Konten · Erste Woche</CardTitle>
        <CardDescription>
          Rückkehr an mindestens einem der Tage 1 bis 7 nach der ersten Anmeldung.
          Erfasste Modulstarts zählen ab Tag 0. Die Quoten berücksichtigen Konten, für die Tag 7 vollständig vergangen ist (UTC).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            ["Wieder aktiv", totals.returned],
            ["Mindestens ein Modul gestartet", totals.opened],
          ] as const).map(([label, count]) => (
            <div key={label} className="rounded-lg border border-surface-200 p-3 dark:border-surface-800">
              <p className="text-sm text-surface-500">{label}</p>
              <p className="mt-1 font-mono text-2xl">
                {percentage(totals.eligible ? count / totals.eligible * 100 : null)}
              </p>
              <p className="text-xs text-surface-500">
                {totals.eligible
                  ? `${number(count)} von ${number(totals.eligible)} Konten`
                  : "Keine vollständig beobachtete erste Woche"}
              </p>
            </div>
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section className="min-w-0">
            <h3 className="mb-2 text-sm font-semibold">Erstanmeldungen pro Tag</h3>
            {dates.length ? (
              <div className="max-h-72 overflow-auto" tabIndex={0} role="region" aria-label="Erstanmeldungen pro Tag">
                <table className="w-full whitespace-nowrap text-left text-xs [&_th]:p-2 [&_td]:p-2">
                  <thead className="text-surface-500">
                    <tr>
                      <th scope="col">Datum (UTC)</th>
                      <th scope="col" className="text-right">Neu</th>
                      <th scope="col" className="text-right">Zurück</th>
                      <th scope="col" className="text-right">Modul genutzt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dates.map((row) => (
                      <tr key={row.day} className="border-t border-surface-200 dark:border-surface-800">
                        <td><time dateTime={row.day}>{row.day}</time></td>
                        <td className="text-right tabular-nums">{number(row.new_users)}</td>
                        {row.eligible ? (
                          <>
                            <td className="text-right tabular-nums">{number(row.returned)} / {number(row.eligible)}</td>
                            <td className="text-right tabular-nums">{number(row.opened_module)} / {number(row.eligible)}</td>
                          </>
                        ) : (
                          <td colSpan={2} className="text-right text-surface-500">Beobachtung läuft</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-surface-500">Keine neuen Konten im Zeitraum.</p>}
          </section>
          <section className="min-w-0">
            <h3 className="mb-2 text-sm font-semibold">Module in der ersten Woche</h3>
            {journey.modules.length ? (
              <ul className="max-h-72 space-y-3 overflow-auto">
                {journey.modules.map((module) => (
                  <li key={module.module}>
                    <div className="mb-1 flex flex-wrap justify-between gap-x-2 text-xs">
                      <span className="break-all font-medium">{module.module}</span>
                      <span className="text-surface-500">{number(module.unique_users)} Konten · {number(module.launches)} Starts</span>
                    </div>
                    <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-800">
                      <div className="h-full rounded-full bg-primary-500"
                        style={{ width: `${module.unique_users / totals.eligible * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-surface-500">Keine Modulstarts in vollständig beobachteten Wochen erfasst.</p>}
          </section>
        </div>
      </CardContent>
    </Card>
  );
}

function Retention({ analytics }: { analytics: Analytics }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users size={17} className="text-primary-600" />
          Rückkehr nach Erstnutzungswoche
        </CardTitle>
        <CardDescription>{analytics.definitions.retention}</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {analytics.retention.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs">
              <thead className="border-b border-surface-200 text-[10px] uppercase tracking-wide text-surface-400 dark:border-surface-800">
                <tr>
                  <th className="px-5 py-3 font-medium">Woche</th>
                  <th className="px-3 py-3 text-right font-medium">Neu</th>
                  <th className="px-3 py-3 text-right font-medium">Tag 1</th>
                  <th className="px-3 py-3 text-right font-medium">Tag 7</th>
                  <th className="px-5 py-3 text-right font-medium">Tag 30</th>
                </tr>
              </thead>
              <tbody>
                {[...analytics.retention].reverse().map((cohort) => (
                  <tr
                    key={cohort.cohort}
                    className="border-b border-surface-100 last:border-0 dark:border-surface-800/70"
                  >
                    <td className="px-5 py-3 font-medium text-surface-700 dark:text-surface-200">
                      {day(cohort.cohort)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-surface-500">
                      {number(cohort.new_users)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono">
                      {percentage(cohort.retention_1d)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono">
                      {percentage(cohort.retention_7d)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono">
                      {percentage(cohort.retention_30d)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-surface-500">
            Noch keine Kohorten verfügbar.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function AnalyticsPage({
  analytics,
  loading,
  error,
  days,
  onDaysChange,
}: {
  analytics: Analytics | null;
  loading: boolean;
  error: string;
  days: number;
  onDaysChange: (days: number) => void;
}) {
  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">Analytics</h1>
      <div className="flex gap-2">
        <Select
          aria-label="Zeitraum"
          value={days}
          onChange={(e) => onDaysChange(Number(e.target.value))}
        >
          {[7, 30, 90, 365].map((value) => (
            <option key={value} value={value}>
              {value} Tage
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
  if (!analytics || analytics.range_days !== days)
    return (
      <div className="space-y-5">
        {header}
        <Card>
          <CardContent className="flex min-h-[280px] items-center justify-center text-sm text-surface-500">
            {loading ? (
              <>
                <RefreshCw size={16} className="mr-2 animate-spin" />
                Laden …
              </>
            ) : error ? (
              <span role="alert" className="text-red-600">
                {error}
              </span>
            ) : (
              "Keine Daten"
            )}
          </CardContent>
        </Card>
      </div>
    );
  const rows = trendRows(analytics);
  const totals = [
    ["Logins", rows.reduce((sum, row) => sum + row.logins, 0)],
    ["Neue Konten", rows.reduce((sum, row) => sum + row.new_users, 0)],
    [
      "Ø aktive Konten / Tag",
      rows.length
        ? rows.reduce((sum, row) => sum + row.active_users, 0) / rows.length
        : 0,
    ],
    [
      "Modulstarts",
      analytics.module_usage.reduce((sum, row) => sum + row.launches, 0),
    ],
  ] as const;
  return (
    <div className="space-y-5">
      {header}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <p className="text-xs text-surface-500">
        {loading
          ? "Laden …"
          : `${rows[0]?.day || "—"} – ${rows.at(-1)?.day || "—"} · UTC · ${new Date(analytics.generated_at).toLocaleString("de-DE")}`}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {totals.map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-xs text-surface-500">{label}</p>
              <p className="mt-2 font-mono text-2xl">
                {value.toLocaleString("de-DE", { maximumFractionDigits: 1 })}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      {analytics.new_user_journey && (
        <NewUserJourney journey={analytics.new_user_journey} />
      )}
      <Retention analytics={analytics} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,.75fr)]">
        <GrowthChart analytics={analytics} />
        <ModuleUsage analytics={analytics} />
      </div>
      <Heatmap analytics={analytics} />
      <Anomalies analytics={analytics} />
    </div>
  );
}
