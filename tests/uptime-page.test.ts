import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { createServer } from 'vite';

// Use the application's Vite JSX transform and aliases without opening a port.
const vite = await createServer({ optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, watch: null } });
let UptimePage;
try {
  ({ UptimePage } = await vite.ssrLoadModule('/src/UptimePage.tsx'));
} finally {
  await vite.close();
}
import type { UptimeStatus } from '../src/api';

function fixture(): UptimeStatus {
  return {
    success: true, service: 'SPH', configured: true, url: '',
    generated_at: '2026-11-15T12:00:00Z',
    schedule: { interval_seconds: 300, incident_interval_seconds: 300, timeout_seconds: 15,
      parallel_accounts: 1, confirmation_accounts: 2, confirmation_delay_seconds: 60,
      request_budget_per_account: 12 },
    alert_configured: false, alert_deliveries: [], daily: [],
    summary_windows: {} as UptimeStatus['summary_windows'],
    current: { checked_at: '2026-11-15T12:00:00Z', status: 'unknown', is_available: null,
      status_code: null, latency_ms: 1, error: 'rate_limited', features: [], monitoring: {
        pool_size: 6, reduced_coverage: false, classification: 'rate_limited', recovery_streak: 0,
        rate_limit_streak: 2, next_probe_at: '2026-11-15T12:20:00', rounds: [],
      } },
    summary: { period_days: 90, period_hours: 2160, checks: 1, available_checks: 0, failed_checks: 0, uptime_percent: null },
    history: [], incidents: [],
  };
}
const render = (uptime: UptimeStatus) => renderToStaticMarkup(
  createElement(UptimePage, { uptime, loading: false, checking: false, error: '', onCheck: () => {} }),
);

test('throttling diagnostics show persisted retry time and the actual probe limits', () => {
  const markup = render(fixture());
  assert.match(markup, /Anfragelimit am gemeinsamen Serverzugang/);
  assert.match(markup, /Nächste Prüfung frühestens/);
  assert.match(markup, /Manuelle Prüfungen beachten dieselbe Wartezeit/);
  assert.match(markup, /Nachprüfung nach 60s mit denselben Konten/);
  assert.match(markup, /Maximal 12 Anfragen je Konto/);
  assert.doesNotMatch(markup, /Nachprüfung nach 15 Sekunden|Nachprüfung nach 15s|vier unterschiedliche|parallel geprüft/);
});

test('older responses do not acquire invented retry timestamps or confirmation delays', () => {
  const data = fixture();
  delete data.schedule.confirmation_delay_seconds;
  delete data.schedule.request_budget_per_account;
  data.current.monitoring = undefined;
  const markup = render(data);
  assert.doesNotMatch(markup, /Nächste Prüfung frühestens|Nachprüfung nach 60s|Maximal 12/);
});

test('active cycles describe sequential probes without claiming four-account expansion', () => {
  const data = fixture();
  data.active_cycle = { phase: 'initial' };
  assert.match(render(data), /Konten werden nacheinander geprüft/);
  data.active_cycle.phase = 'confirmation';
  assert.match(render(data), /Die einmalige Nachprüfung läuft/);
  assert.doesNotMatch(render(data), /zwei neue Konten|parallel/);
});
