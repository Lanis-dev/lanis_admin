export type AdminUser = {
  user_id: string
  school_id: string
  username: string
  display_name?: string | null
  email?: string | null
  class_name?: string | null
  first_seen?: string | null
  last_login?: string | null
  last_seen?: string | null
  login_count: number
  session_count: number
  total_active_seconds: number
  activity_state: 'active' | 'inactive' | 'dormant'
}

export type School = { id: string; name: string; location: string }
export type District = { id: string; name: string; schools: School[] }

export type SchoolUsage = {
  school_id: string
  name: string
  location: string
  district: string
  latitude: number | null
  longitude: number | null
  coordinate_source: string | null
  known_users: number
  active_users_24h: number
  active_users_7d: number
  active_users_range: number
  logins: number
}

export type SchoolMap = {
  success: boolean
  generated_at: string
  range_days: number
  coordinate_note: string
  summary: { schools: number; mapped_schools: number; known_users: number; active_users_24h: number; active_users_7d: number }
  schools: SchoolUsage[]
}

export type SchoolDetail = {
  success: boolean
  generated_at: string
  school: {
    school_id: string
    name: string
    location: string
    district: string
    latitude: number | null
    longitude: number | null
    coordinate_source: string | null
  }
  stats: {
    known_users: number
    active_users_24h: number
    active_users_7d: number
    logins: number
    sessions: number
    total_active_seconds: number
    first_login: string | null
    last_activity: string | null
  }
  coordinate_note: string
  users: AdminUser[]
}

export type Overview = {
  success: boolean
  generated_at: string
  range_days: number
  definitions: {
    active_time: string
    active_state: string
  }
  summary: {
    total_users: number
    unique_schools: number
    recent_updates_24h: number
    new_users_today: number
    active_users_24h: number
    active_users_7d: number
    dormant_users: number
    inactive_users: number
    login_count: number
    total_active_seconds: number
    session_count: number
    average_active_seconds_per_user: number
  }
  login_series: Array<{ day: string; logins: number; unique_users: number }>
  runtime: {
    provider: string
    session_cache: string
    queue?: { running: boolean; pending_tasks: number; active_tasks: number; completed_tasks: number }
  }
}

export type Analytics = {
  success: boolean
  generated_at: string
  range_days: number
  growth: Array<{ day: string; new_users: number; active_users: number; active_schools: number; logins: number }>
  login_series: Array<{ day: string; logins: number }>
  heatmap: Array<{ weekday: number; hour: number; events: number; unique_users: number }>
  module_usage: Array<{ module: string; launches: number; unique_users: number }>
  anomalies: Array<{ day: string; metric: string; value: number; baseline: number; direction: 'spike' | 'drop'; severity: 'medium' | 'high' }>
  retention: Array<{ cohort: string; new_users: number; retention_1d: number | null; retention_7d: number | null; retention_30d: number | null }>
  definitions: { heatmap: string; modules: string; anomalies: string; retention: string }
}

export type AuditEvent = {
  id: number
  occurred_at: string
  actor_user_id: string
  target_user_id?: string | null
  action: string
}

export type FeedbackReport = {
  id: number
  category: 'feature' | 'bug' | 'general'
  title: string
  details: string
  page: string | null
  submitter_user_id: string
  support_context?: { release: string; page: string; request_ids: string[] } | null
  created_at: string
  status: 'open' | 'done'
  done_at: string | null
  done_by: string | null
}

export type UptimeMonitoring = {
  pool_source?: 'registered_users'
  activity_window_days?: number
  pool_size: number
  reduced_coverage: boolean
  classification: 'healthy' | 'transient' | 'isolated' | 'confirmed' | 'inconclusive' | 'recovering' | 'insufficient_accounts'
  recovery_streak: number
  observed_status?: 'up' | 'degraded' | 'down' | 'unknown'
  confidence?: 'confirmed' | 'limited' | 'inconclusive'
  scope?: 'account' | 'school' | 'multiple_schools' | 'sampled_accounts' | 'unknown'
  sampled_accounts?: number
  completed_accounts?: number
  expected_accounts?: number
  failed_accounts?: number
  repeated_failures?: number
  rounds: Array<{
    name: 'initial' | 'confirmation'
    results: Array<{
      account: string
      school_group?: number
      status: 'up' | 'down' | 'degraded' | 'unknown'
      latency_ms?: number | null
      error?: string | null
      features?: UptimeFeature[]
    }>
  }>
}

export type UptimeCheck = {
  checked_at: string
  url: string
  status: 'up' | 'degraded' | 'down' | 'unknown' | 'not_configured'
  is_available: boolean | null
  status_code: number | null
  latency_ms: number | null
  error: string | null
  features?: UptimeFeature[]
  monitoring?: UptimeMonitoring
}

export type UptimeFeature = {
  name: 'login' | 'modules'
  status: 'up' | 'degraded' | 'down' | 'unknown' | 'skipped' | 'not_configured'
  is_available: boolean | null
  latency_ms: number | null
  error: string | null
  module_count?: number | null
  opened_count?: number | null
}

export type UptimeDaily = {
  day: string
  checks: number
  available_checks: number
  failed_checks: number
  uptime_percent: number | null
  status: 'up' | 'degraded' | 'down' | 'unknown'
}

export type UptimeIncident = {
  confidence?: UptimeMonitoring['confidence']
  scope?: UptimeMonitoring['scope']
  started_at: string
  resolved_at: string | null
  duration_seconds: number | null
  status: 'degraded' | 'down'
  checks: number
  affected_features: string[]
  last_checked_at: string
  error: string | null
}

export type UptimeWindow = {
  period_days: number
  checks: number
  available_checks: number
  failed_checks: number
  uptime_percent: number | null
  coverage_percent: number
  latency: { overall: { median: number | null; p95: number | null }; features: Record<string, { median: number | null; p95: number | null }> }
}

export type UptimeStatus = {
  success: boolean
  service: string
  configured: boolean
  url: string
  generated_at: string
  schedule: { interval_seconds: number; incident_interval_seconds: number; timeout_seconds: number; pool_size?: number; parallel_accounts?: number; confirmation_accounts?: number; probe_deadline_seconds?: number }
  active_cycle?: { phase: 'initial' | 'waiting' | 'confirmation' } | null
  alert_configured: boolean
  alert_deliveries: Array<{ created_at: string; transition: string; outcome: 'delivered' | 'failed'; error_code: string | null }>
  daily: UptimeDaily[]
  summary_windows: Record<'24h' | '7d' | '30d' | '90d', UptimeWindow>
  current: {
    checked_at: string | null
    status: 'up' | 'degraded' | 'down' | 'not_configured' | 'unknown'
    is_available: boolean | null
    status_code: number | null
    latency_ms: number | null
    error: string | null
    features?: UptimeFeature[]
    monitoring?: UptimeMonitoring
  }
  summary: {
    period_days: number
    period_hours: number
    checks: number
    available_checks: number
    failed_checks: number
    uptime_percent: number | null
  }
  history: UptimeCheck[]
  incidents: UptimeIncident[]
}

export type UserDetail = {
  success: boolean
  user: AdminUser
  profile: Record<string, unknown>
  credentials: { available: boolean; created_at?: string | null; expires_at?: string | null }
  state: {
    preferences: Record<string, unknown>
    notification_preferences: Record<string, unknown>
    custom_lessons: unknown[]
    class_links: Record<string, string>
    push_subscription_count: number
  }
}

// Vite proxies `/api` during local development, while the static Pages
// deployment needs to call the protected backend directly.
const defaultBaseUrl = import.meta.env.DEV ? '/api' : 'https://lanis-backend.joancode.dev'
const baseUrl = (import.meta.env.VITE_API_BASE_URL || defaultBaseUrl).replace(/\/$/, '')

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('X-Admin-Token', token)
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(typeof body.detail === 'string' ? body.detail : `Request failed (${response.status})`)
  }
  return body as T
}

export async function login(schoolId: string, username: string, password: string) {
  return request<{ access_token: string; expires_in: number; school_id: string; username: string }>(
    '/admin/auth/login',
    { method: 'POST', body: JSON.stringify({ school_id: schoolId, username, password }) },
  )
}

export async function getSchools(signal?: AbortSignal) {
  return request<{ success: boolean; districts: District[] }>('/school-list', { signal })
}

export async function getOverview(token: string, days: number) {
  return request<Overview>(`/admin/metrics/overview?days=${days}`, {}, token)
}

export async function getAnalytics(token: string, days = 90) {
  return request<Analytics>(`/admin/metrics/analytics?days=${days}`, {}, token)
}

export async function getAudit(
  token: string,
  options: { offset?: number; query?: string; action?: string } = {},
) {
  const params = new URLSearchParams({
    limit: '200',
    offset: String(options.offset || 0),
  })
  if (options.query?.trim()) params.set('query', options.query.trim())
  if (options.action) params.set('action', options.action)
  return request<{ success: boolean; events: AuditEvent[]; total: number; limit: number; offset: number }>(
    `/admin/audit?${params.toString()}`,
    {},
    token,
  )
}

export async function getFeedback(token: string, status: 'open' | 'done', offset = 0, limit = 50) {
  return request<{ success: boolean; reports: FeedbackReport[]; total: number; limit: number; offset: number }>(
    `/admin/feedback?status=${status}&limit=${limit}&offset=${offset}`,
    {},
    token,
  )
}

export async function setFeedbackStatus(token: string, reportId: number, status: FeedbackReport['status']) {
  return request<{ success: boolean; report: FeedbackReport }>(
    `/admin/feedback/${reportId}`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token,
  )
}

export async function getUptime(token: string) {
  return request<UptimeStatus>('/admin/uptime', {}, token)
}

export async function runUptimeCheck(token: string) {
  return request<UptimeStatus>('/admin/uptime/check', { method: 'POST' }, token)
}

export async function getSchoolMap(token: string, days: number) {
  return request<SchoolMap>(`/admin/metrics/schools/map?days=${days}`, {}, token)
}

export async function getSchoolDetail(token: string, schoolId: string) {
  return request<SchoolDetail>(`/admin/schools/${encodeURIComponent(schoolId)}`, {}, token)
}

export async function getUsers(token: string, search = '', state = '') {
  const params = new URLSearchParams({ limit: '200' })
  if (search) params.set('search', search)
  if (state) params.set('state', state)
  return request<{ users: AdminUser[]; total: number }>(`/admin/users?${params}`, {}, token)
}

export async function getUserDetail(token: string, userId: string) {
  return request<UserDetail>(`/admin/users/${encodeURIComponent(userId)}`, {}, token)
}

export type SchoolProfile = {
  school_id: string; name: string; city: string; short_name: string; login_url: string
  palette: Record<string, string | null>
  assets: { logo: string | null; campus: Record<string, string | null> }
  last_modified: string | number | null
}

export function getSchoolDirectory(signal?: AbortSignal) {
  return request<{ success: boolean; schools: Array<{ school_id: string; name: string; city: string }> }>('/schools', { signal })
}

export function getSchoolProfile(id: string, signal?: AbortSignal) {
  return request<{ success: boolean; school: SchoolProfile }>(`/schools/${encodeURIComponent(id)}/data`, { signal })
}

export type DiagnosticMetadata = { diagnostic_id: string; kind: string; created_at: number; expires_at: number }
export type TechnicalRequest = { request_id: string; endpoint: string; method: string; status: number; duration_ms: number; created_at: number }
export type Investigation = { user_id: string; account_ref: string; diagnostics: DiagnosticMetadata[]; recent_requests: TechnicalRequest[] }
export type Diagnostic = { diagnostic_id: string; user_id: string; created_at: number; expires_at: number; details: { kind: string; message: string; stack?: string; request_id?: string } }
export type AnalyticsQuality = { requests: number; server_failures: number; affected_accounts: number; diagnostics: number; linked_accounts: number; coverage: string; alerts: Array<{ kind: string; severity: string; message: string }> }
export function investigateAccount(token: string, reference: string, signal?: AbortSignal) {
  return request<Investigation>(`/admin/analytics/${reference.startsWith('la_') ? 'investigate' : 'users'}/${encodeURIComponent(reference)}`, { signal, cache: 'no-store' }, token)
}
export function readDiagnostic(token: string, reference: string, signal?: AbortSignal) {
  return request<Diagnostic>(`/admin/analytics/diagnostics/${encodeURIComponent(reference)}`, { signal, cache: 'no-store' }, token)
}
export function readRequestDiagnostics(token: string, reference: string, signal?: AbortSignal) {
  return request<{ diagnostics: Diagnostic[] }>(`/admin/analytics/requests/${encodeURIComponent(reference)}`, { signal, cache: 'no-store' }, token)
}
export function getAnalyticsQuality(token: string, signal?: AbortSignal) {
  return request<AnalyticsQuality>('/admin/analytics/quality', { signal, cache: 'no-store' }, token)
}

export type BetaRequest = { request_id: string; email: string; created_at: number; updated_at: number; approved_at: number | null; revision: string }
export const getBetaRequests = (token: string) => request<{ requests: BetaRequest[] }>('/admin/android-beta', {}, token)
export const approveBetaRequests = (token: string, requests: BetaRequest[]) => request('/admin/android-beta/approve', { method: 'POST', body: JSON.stringify({ requests: requests.map(({ request_id, revision }) => ({ request_id, revision })) }) }, token)
export const exportBetaRequests = (token: string, existing_addresses: string[]) => request<{ csv: string }>('/admin/android-beta/export', { method: 'POST', body: JSON.stringify({ existing_addresses }) }, token)
