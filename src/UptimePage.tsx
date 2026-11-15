import { useState } from "react";
import { UptimeStatus, UptimeMonitoring } from "./api";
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
  unknown: "Unbestätigt",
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

const classifications: Record<UptimeMonitoring['classification'], string> = {
  healthy: 'Alle Prüfungen erfolgreich',
  rate_limited: 'Anfragelimit am gemeinsamen Serverzugang · Messung unbekannt',
  transient: 'Kurzzeitiger Fehler · Nachprüfung erfolgreich',
  isolated: 'Teilweise beeinträchtigt · einzelnes Testkonto betroffen',
  confirmed: 'Beeinträchtigung durch mehrere Konten bestätigt',
  inconclusive: 'Nachprüfung unvollständig · Status unbestätigt',
  recovering: 'Wiederherstellung wird bestätigt',
  insufficient_accounts: 'Mindestens zwei berechtigte Nutzerkonten erforderlich',
};

const confidenceLabels = {
  confirmed: 'Bestätigte Messung',
  limited: 'Begrenzte Aussagekraft',
  inconclusive: 'Unzureichende Evidenz',
};
const scopeLabels = {
  account: 'Ein Testkonto',
  school: 'Eine getestete Schule',
  multiple_schools: 'Mehrere getestete Schulen',
  sampled_accounts: 'Getestete Konten',
  unknown: 'Umfang unbekannt',
};

function MonitoringRound({ monitoring }: { monitoring: UptimeMonitoring }) {
  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="text-base">Kontoprüfung</CardTitle>
          <p className="mt-2 text-sm text-surface-500">{classifications[monitoring.classification]}</p>
        </div>
        <Badge variant={monitoring.reduced_coverage ? 'warning' : 'secondary'}>
          {monitoring.pool_size} Konten im Pool
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {(monitoring.confidence || monitoring.scope) && (
          <dl className="grid gap-3 rounded-xl bg-surface-50 p-4 text-xs dark:bg-surface-800/50 sm:grid-cols-2">
            {monitoring.confidence && <div><dt className="text-surface-500">Aussagekraft</dt><dd className="mt-1 font-medium">{confidenceLabels[monitoring.confidence]}</dd></div>}
            {monitoring.scope && <div><dt className="text-surface-500">Beobachteter Umfang</dt><dd className="mt-1 font-medium">{scopeLabels[monitoring.scope]}</dd></div>}
            {monitoring.completed_accounts !== undefined && <div><dt className="text-surface-500">Vollständige Prüfungen</dt><dd className="mt-1 font-medium">{monitoring.completed_accounts} / {monitoring.expected_accounts ?? monitoring.sampled_accounts}</dd></div>}
            {monitoring.repeated_failures !== undefined && <div><dt className="text-surface-500">In beiden Runden fehlgeschlagen</dt><dd className="mt-1 font-medium">{monitoring.repeated_failures} {monitoring.repeated_failures === 1 ? 'Konto' : 'Konten'}</dd></div>}
          </dl>
        )}
        {monitoring.classification === 'isolated' && (
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            Der Fehler betrifft ein einzelnes Testkonto und zählt nicht als allgemeine Beeinträchtigung der Verfügbarkeit. Die Ursache kann beim Konto oder seiner Schule liegen.
          </p>
        )}
        {monitoring.reduced_coverage && (
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            Eingeschränkte Stichprobe: Die geprüften Konten decken nicht alle Schulen, Konten oder Netzwerke ab.
          </p>
        )}
        {monitoring.classification === 'rate_limited' && (
          <p role="status" className="rounded-lg bg-surface-100 p-3 text-sm text-surface-700 dark:bg-surface-800 dark:text-surface-200">
            Weitere Prüfungen werden nach einer Wartezeit automatisch fortgesetzt. Unbekannte Messungen zählen weder als verfügbar noch als ausgefallen und bestätigen keine Wiederherstellung.
            {monitoring.rate_limit_streak != null && <> Aufeinanderfolgende Anfragelimits: {monitoring.rate_limit_streak}.</>}
          </p>
        )}
        {monitoring.next_probe_at && (
          <p className="text-xs text-surface-500">Nächste Prüfung frühestens: {timestamp(/(?:Z|[+-]\d{2}:\d{2})$/.test(monitoring.next_probe_at) ? monitoring.next_probe_at : `${monitoring.next_probe_at}Z`)}. Manuelle Prüfungen beachten dieselbe Wartezeit.</p>
        )}
        {monitoring.classification === 'recovering' && (
          <p className="text-sm text-surface-500">{monitoring.recovery_streak} von 2 erfolgreichen regulären Prüfrunden. Der Vorfall bleibt bis zur Bestätigung offen.</p>
        )}
        {monitoring.rounds.map((round) => (
          <section key={round.name} aria-label={round.name === 'initial' ? 'Erste Prüfrunde' : 'Nachprüfung'}>
            <h3 className="mb-2 text-xs font-medium text-surface-500">
              {round.name === 'initial' ? '01 · Erste Prüfrunde' : '02 · Nachprüfung'} · {round.results.length} Konten
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {round.results.map((result) => (
                <div key={result.account} className="rounded-xl border border-surface-200 p-4 dark:border-surface-700">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <strong className="font-medium">{result.account.replace('Account', 'Konto')}</strong>
                    <span className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${colors[result.status]}`} />{labels[result.status]}</span>
                  </div>
                  <p className="mt-2 text-xs text-surface-500">
                    {(result.features || []).map((feature) => `${componentName(feature.name)}: ${labels[feature.status]}`).join(' · ') || 'Kein vollständiges Ergebnis'}
                  </p>
                  <p className="mt-2 break-all font-mono text-xs text-surface-500">{result.school_group ? `Schulgruppe ${result.school_group} · ` : ''}{ms(result.latency_ms)}{result.error ? ` · ${result.error}` : ''}{result.request_count == null ? '' : ` · ${result.request_count} Anfragen`}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
        {monitoring.pool_source === 'registered_users' && <p className="text-xs text-surface-500">Zufällige Auswahl aus registrierten Konten mit abgeschlossenem Onboarding und Aktivität in den letzten {monitoring.activity_window_days ?? 30} Tagen. Prüfungen verlängern dieses Aktivitätsfenster nicht.</p>}
        <p className="text-xs text-surface-500">Kontonummern gelten nur für diesen Prüfzyklus. Alle Konten nutzen denselben Serverzugang und sind keine unabhängigen Netzwerkstandorte.</p>
      </CardContent>
    </Card>
  );
}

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
        <Button disabled={checking || !!uptime.active_cycle} onClick={onCheck}>
          {checking || uptime.active_cycle ? "Prüfung läuft …" : "Jetzt prüfen"}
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
              name: feature.name === 'modules' ? 'Modulübersicht' : componentName(feature.name),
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
                  <p className={`mt-1 break-all font-mono text-xs ${service.status === 'down' || service.status === 'degraded' ? 'text-red-600' : 'text-surface-500'}`}>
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
        {uptime.schedule.interval_seconds}s · {uptime.schedule.confirmation_delay_seconds == null ? 'Einmalige Nachprüfung bei funktionalen Fehlern' : `Nachprüfung nach ${uptime.schedule.confirmation_delay_seconds}s mit denselben Konten`}
        {uptime.schedule.request_budget_per_account != null && <> · Maximal {uptime.schedule.request_budget_per_account} Anfragen je Konto, einschließlich Weiterleitungen</>}
      </p>
      <p className="text-xs text-surface-500">Geprüft werden Anmeldung und Modulübersicht, keine einzelnen Moduloperationen.</p>
      {uptime.active_cycle && <p role="status" className="rounded-xl border border-primary-200 bg-primary-50 p-4 text-sm text-primary-800 dark:border-primary-800 dark:bg-primary-950/30 dark:text-primary-200">
        {uptime.active_cycle.phase === 'initial' ? (uptime.schedule.parallel_accounts === 1 ? 'Konten werden nacheinander geprüft.' : 'Konten werden geprüft.') : uptime.active_cycle.phase === 'waiting' ? 'Funktionaler Fehler erkannt. Die Nachprüfung folgt nach einer Wartezeit.' : 'Die einmalige Nachprüfung läuft.'}
        {' '}Das letzte abgeschlossene Ergebnis bleibt bis dahin sichtbar.
      </p>}
      {current.monitoring && <MonitoringRound monitoring={current.monitoring} />}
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
                    {item.confidence && <p className="mt-1 text-xs text-surface-500">{confidenceLabels[item.confidence]}</p>}
                    {item.scope && <p className="mt-1 text-xs text-surface-500">{scopeLabels[item.scope]}</p>}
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
                  <TableCell className="text-xs">{item.error || "—"}
                    {item.monitoring && <details className="mt-2"><summary className="cursor-pointer text-primary-600">Prüfrunden ansehen</summary><div className="mt-3 min-w-64"><MonitoringRound monitoring={item.monitoring} /></div></details>}</TableCell>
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
