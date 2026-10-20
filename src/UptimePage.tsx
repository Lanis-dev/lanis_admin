import { useState } from "react";
import { UptimeStatus } from "./api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const labels: Record<string, string> = {
  up: "Betriebsbereit",
  degraded: "Beeinträchtigt",
  down: "Ausfall",
  unknown: "Keine Daten",
  not_configured: "Nicht konfiguriert",
  skipped: "Übersprungen",
};
const colors: Record<string, string> = {
  up: "bg-emerald-500",
  degraded: "bg-amber-400",
  down: "bg-red-500",
  unknown: "bg-surface-300 dark:bg-surface-700",
  not_configured: "bg-surface-300 dark:bg-surface-700",
  skipped: "bg-surface-300 dark:bg-surface-700",
};
const timestamp = (value: string | null) =>
  value ? new Date(value).toLocaleString("de-DE") : "—";
const percent = (value: number | null | undefined) =>
  value == null
    ? "—"
    : `${value.toLocaleString("de-DE", { maximumFractionDigits: 2 })} %`;
const ms = (value: number | null | undefined) =>
  value == null ? "—" : `${value.toLocaleString("de-DE")} ms`;
const componentName = (name: string) =>
  ({ login: "Anmeldung", modules: "Module" })[name] || name;

export function UptimePage({
  uptime,
  loading,
  checking,
  error,
  onCheck,
}: {
  uptime: UptimeStatus | null;
  loading: boolean;
  checking: boolean;
  error: string;
  onCheck: () => void;
}) {
  const [period, setPeriod] = useState<"24h" | "7d" | "30d" | "90d">("90d");
  const [selectedDay, setSelectedDay] = useState("");
  const [incidentState, setIncidentState] = useState("");
  const [component, setComponent] = useState("");
  if (!uptime)
    return (
      <Card>
        <CardContent className="space-y-3 p-8">
          <p role={error ? "alert" : undefined}>
            {loading ? "Laden …" : error || "Keine Daten"}
          </p>
          <Button disabled={checking} onClick={onCheck}>
            Erneut prüfen
          </Button>
        </CardContent>
      </Card>
    );
  const { current } = uptime;
  const summary = uptime.summary_windows?.[period];
  const days = period === "24h" ? 1 : parseInt(period);
  const anchor = new Date(uptime.generated_at);
  const daily = Array.from({ length: days }, (_, i) => {
    const day = new Date(
      Date.UTC(
        anchor.getUTCFullYear(),
        anchor.getUTCMonth(),
        anchor.getUTCDate() - days + 1 + i,
      ),
    )
      .toISOString()
      .slice(0, 10);
    return (
      uptime.daily.find((item) => item.day === day) || {
        day,
        status: "unknown",
        checks: 0,
        uptime_percent: null,
        available_checks: 0,
        failed_checks: 0,
      }
    );
  });
  const cutoff = Date.parse(uptime.generated_at) - days * 86400000;
  const incidents = uptime.incidents.filter(
    (item) =>
      (!incidentState ||
        (incidentState === "open" ? !item.resolved_at : !!item.resolved_at)) &&
      (!component || item.affected_features.includes(component)) &&
      (!item.resolved_at || Date.parse(item.resolved_at) >= cutoff),
  );
  const detail = daily.find((item) => item.day === selectedDay);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Status</h1>
        <Button disabled={checking} onClick={onCheck}>
          {checking ? "Prüft …" : "Jetzt prüfen"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <Card>
        <CardContent className="divide-y p-0">
          {[
            {
              name: "Schulportal Hessen",
              status: current.status,
              latency: current.latency_ms,
              error: current.error,
            },
            ...(current.features || []).map((feature) => ({
              ...feature,
              name: componentName(feature.name),
              latency: feature.latency_ms,
            })),
          ].map((service) => (
            <div
              key={service.name}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
            >
              <div>
                <p className="font-medium">{service.name}</p>
                {service.error && (
                  <p className="mt-1 break-all font-mono text-xs text-red-600">
                    {service.error}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span className="font-mono text-xs text-surface-500">
                  {ms(service.latency)}
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${colors[service.status]}`}
                  />
                  {labels[service.status]}
                </span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      <p className="text-xs text-surface-500">
        {timestamp(current.checked_at)} · Intervall{" "}
        {uptime.schedule.interval_seconds}s · Incident{" "}
        {uptime.schedule.incident_interval_seconds}s
      </p>
      <div className="flex flex-wrap gap-2">
        {(["24h", "7d", "30d", "90d"] as const).map((key) => (
          <Button
            key={key}
            size="sm"
            variant={period === key ? "default" : "outline"}
            aria-pressed={period === key}
            onClick={() => {
              setPeriod(key);
              setSelectedDay("");
            }}
          >
            {key}
          </Button>
        ))}
      </div>
      <Card>
        <CardHeader>
          <div className="flex items-end justify-between">
            <CardTitle className="text-base">
              {period === "24h" ? "Letzte 24 Stunden" : `Letzte ${days} Tage`}
            </CardTitle>
            <span className="text-3xl font-semibold tabular-nums">
              {percent(summary?.uptime_percent)}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-6 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
            {[
              ["Abdeckung", percent(summary?.coverage_percent)],
              ["Checks", summary?.checks ?? "—"],
              ["Median", ms(summary?.latency.overall.median)],
              ["p95", ms(summary?.latency.overall.p95)],
            ].map(([label, value]) => (
              <div key={label}>
                <span className="text-surface-500">{label}</span>
                <p className="mt-1 font-mono text-base">{value}</p>
              </div>
            ))}
          </div>
          {period === "24h" ? (
            <div
              className="flex flex-wrap gap-2"
              aria-label="Checks der letzten 24 Stunden"
            >
              {uptime.history
                .filter((check) => Date.parse(check.checked_at) >= cutoff)
                .map((check, index) => (
                  <span
                    key={index}
                    tabIndex={0}
                    title={`${timestamp(check.checked_at)} · ${labels[check.status]} · ${ms(check.latency_ms)}`}
                    aria-label={`${timestamp(check.checked_at)} · ${labels[check.status]} · ${ms(check.latency_ms)}`}
                    className={`h-4 w-4 rounded-full ${colors[check.status]}`}
                  />
                ))}
              {!uptime.history.some(
                (check) => Date.parse(check.checked_at) >= cutoff,
              ) && (
                <p className="text-sm text-surface-500">
                  Keine Checks im Verlauf
                </p>
              )}
            </div>
          ) : (
            <div
              className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-2 sm:grid-cols-[repeat(18,minmax(0,1fr))]"
              aria-label="Tagesstatus UTC"
            >
              {daily.map((day) => (
                <button
                  key={day.day}
                  onClick={() => setSelectedDay(day.day)}
                  aria-label={`${day.day}: ${labels[day.status]}, ${percent(day.uptime_percent)}, ${day.checks} Checks`}
                  aria-pressed={selectedDay === day.day}
                  title={`${day.day} · ${labels[day.status]} · ${percent(day.uptime_percent)}`}
                  className={`aspect-square rounded-full outline-offset-4 focus-visible:outline focus-visible:outline-2 ${colors[day.status]} ${selectedDay === day.day ? "ring-2 ring-primary-600 ring-offset-2 dark:ring-offset-surface-900" : ""}`}
                />
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-surface-500">
            {["up", "degraded", "down", "unknown"].map((status) => (
              <span key={status} className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${colors[status]}`} />
                {labels[status]}
              </span>
            ))}
            <span className="ml-auto">UTC</span>
          </div>
          {detail && (
            <div aria-live="polite" className="mt-4 border-t pt-3 text-sm">
              {detail.day} · {labels[detail.status]} ·{" "}
              {percent(detail.uptime_percent)} · {detail.available_checks}/
              {detail.checks} Checks
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">
            Störungen · {incidents.length}
          </CardTitle>
          <div className="flex gap-2">
            <Select
              aria-label="Komponente"
              value={component}
              onChange={(e) => setComponent(e.target.value)}
            >
              <option value="">Alle Komponenten</option>
              <option value="login">Anmeldung</option>
              <option value="modules">Module</option>
            </Select>
            <Select
              aria-label="Incident-Status"
              value={incidentState}
              onChange={(e) => setIncidentState(e.target.value)}
            >
              <option value="">Alle Status</option>
              <option value="open">Offen</option>
              <option value="resolved">Behoben</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Beginn / Ende</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Dauer</TableHead>
                <TableHead>Komponenten / Fehler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {incidents.map((item) => (
                <TableRow key={item.started_at}>
                  <TableCell className="whitespace-nowrap text-xs">
                    {timestamp(item.started_at)}
                    <span className="block text-surface-500">
                      {timestamp(item.resolved_at)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={item.resolved_at ? "secondary" : "warning"}>
                      {item.resolved_at ? "Behoben" : labels[item.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    {Math.ceil(
                      (item.duration_seconds ??
                        (Date.parse(uptime.generated_at) -
                          Date.parse(item.started_at)) /
                          1000) / 60,
                    )}{" "}
                    min
                  </TableCell>
                  <TableCell className="text-xs">
                    {item.affected_features.map(componentName).join(", ")}
                    {item.error && (
                      <p className="break-all font-mono text-red-600">
                        {item.error}
                      </p>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!incidents.length && (
            <p className="p-6 text-sm text-surface-500">Keine Störungen</p>
          )}
        </CardContent>
      </Card>
      <details className="rounded-xl border bg-white p-4 dark:bg-surface-900">
        <summary className="cursor-pointer text-sm font-medium">
          Checks & Benachrichtigungen
        </summary>
        <div className="mt-4 space-y-4">
          <p className="break-all font-mono text-xs text-surface-500">
            {uptime.url} · Timeout {uptime.schedule.timeout_seconds}s · Discord{" "}
            {uptime.alert_configured ? "aktiv" : "inaktiv"}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Zeitpunkt</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>HTTP</TableHead>
                <TableHead>Latenz</TableHead>
                <TableHead>Fehler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {uptime.history.map((item, i) => (
                <TableRow key={`${item.checked_at}-${i}`}>
                  <TableCell className="whitespace-nowrap text-xs">
                    {timestamp(item.checked_at)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {labels[item.status]}
                  </TableCell>
                  <TableCell>{item.status_code ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    {ms(item.latency_ms)}
                  </TableCell>
                  <TableCell className="text-xs">{item.error || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Zeitpunkt</TableHead>
                <TableHead>Übergang</TableHead>
                <TableHead>Zustellung</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {uptime.alert_deliveries.map((item, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs">
                    {timestamp(item.created_at)}
                  </TableCell>
                  <TableCell>{item.transition}</TableCell>
                  <TableCell>
                    {item.outcome}
                    {item.error_code ? ` · ${item.error_code}` : ""}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </div>
  );
}
