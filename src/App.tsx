import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { latLngBounds } from 'leaflet'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Copy,
  Eye,
  Globe2,
  HeartPulse,
  LayoutDashboard,
  MessageSquareText,
  LogOut,
  MapPinned,
  Moon,
  RefreshCw,
  Search,
  School as SchoolIcon,
  ShieldCheck,
  ScrollText,
  Sun,
  Users,
} from 'lucide-react'
import {
  AdminUser,
  Analytics,
  AuditEvent,
  getOverview,
  getAnalytics,
  getAudit,
  getSchoolDetail,
  getSchoolMap,
  getSchools,
  getUserDetail,
  getUsers,
  getUptime,
  login,
  Overview,
  revealPassword,
  SchoolDetail,
  SchoolMap,
  SchoolUsage,
  stepUp,
  UptimeCheck,
  UptimeDaily,
  UptimeFeature,
  UptimeIncident,
  UptimeStatus,
  runUptimeCheck,
  UserDetail,
} from './api'
import { AnalyticsPage } from './AnalyticsPage'
import { AuditPage } from './AuditPage'
import { FeedbackPage } from './FeedbackPage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const TOKEN_KEY = 'lanis_admin_access_token'
type Page = 'overview' | 'analytics' | 'audit' | 'users' | 'schools' | 'uptime' | 'feedback' | 'system' | 'school' | 'user'
type RouteState = { page: Page; id?: string }
type StepUpSession = { adminToken: string; stepUpToken: string; expiresAt: number }

let stepUpSession: StepUpSession | null = null

function getStepUpToken(adminToken: string) {
  if (!stepUpSession || stepUpSession.adminToken !== adminToken || stepUpSession.expiresAt <= Date.now()) {
    if (stepUpSession?.adminToken === adminToken) stepUpSession = null
    return null
  }
  return stepUpSession.stepUpToken
}

function rememberStepUp(adminToken: string, stepUpToken: string, expiresIn: number) {
  const lifetimeSeconds = Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 300
  stepUpSession = {
    adminToken,
    stepUpToken,
    // Keep a small clock-skew buffer so an almost-expired token is never sent.
    expiresAt: Date.now() + Math.max(0, (lifetimeSeconds * 1000) - 10_000),
  }
}

function clearStepUpSession() {
  stepUpSession = null
}

function number(value?: number) {
  return new Intl.NumberFormat('de-DE').format(value || 0)
}

function date(value?: string | null, withTime = false) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('de-DE', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { day: '2-digit', month: 'short' }).format(new Date(value))
}

function duration(seconds?: number | null) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '—'
  const minutes = Math.round((seconds || 0) / 60)
  if (minutes < 60) return `${minutes} Min.`
  const hours = Math.floor(minutes / 60)
  return `${hours} Std.${minutes % 60 ? ` ${minutes % 60} Min.` : ''}`
}

function statusLabel(value: AdminUser['activity_state']) {
  return value === 'active' ? 'Aktiv' : value === 'inactive' ? 'Inaktiv' : 'Ruhend'
}

function statusVariant(value: AdminUser['activity_state']) {
  return value === 'active' ? 'success' : value === 'inactive' ? 'warning' : 'muted'
}

function uptimeStatusLabel(value: UptimeStatus['current']['status']) {
  return value === 'up' ? 'Erreichbar' : value === 'degraded' ? 'Beeinträchtigt' : value === 'down' ? 'Nicht erreichbar' : value === 'not_configured' ? 'Zugangsdaten fehlen' : 'Noch nicht geprüft'
}

function uptimeStatusVariant(value: UptimeStatus['current']['status']) {
  return value === 'up' ? 'success' : value === 'degraded' || value === 'not_configured' ? 'warning' : 'muted'
}

function uptimeStatusClasses(value: UptimeStatus['current']['status']) {
  return value === 'up' ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300' : value === 'degraded' || value === 'not_configured' ? 'border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300' : value === 'down' ? 'border-red-200 bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-300' : 'border-surface-200 bg-surface-50 text-surface-600 dark:bg-surface-800 dark:text-surface-300'
}

function uptimeFeatureLabel(name: UptimeFeature['name']) {
  return name === 'login' ? 'Anmeldung' : 'Module'
}

function uptimeFeatureStatusLabel(value: UptimeFeature['status']) {
  return value === 'up' ? 'Erfolgreich' : value === 'down' ? 'Fehlgeschlagen' : value === 'skipped' ? 'Übersprungen' : 'Nicht konfiguriert'
}

function uptimeFeatureStatusVariant(value: UptimeFeature['status']) {
  return value === 'up' ? 'success' : value === 'down' ? 'warning' : 'muted'
}

function intervalLabel(seconds: number) {
  if (seconds >= 3600) return `${Math.round(seconds / 3600)} Std.`
  return `${Math.round(seconds / 60)} Min.`
}

function uptimeDayGrid(daily: UptimeDaily[]) {
  const byDay = new Map(daily.map((item) => [item.day, item]))
  const today = new Date()
  const days: UptimeDaily[] = []
  for (let offset = 89; offset >= 0; offset -= 1) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset))
    const key = day.toISOString().slice(0, 10)
    days.push(byDay.get(key) || { day: key, checks: 0, available_checks: 0, failed_checks: 0, uptime_percent: null, status: 'unknown' })
  }
  return days
}

function normalizeSearch(text: string) {
  return text.toLocaleLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function levenshtein(a: string, b: string) {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = previous[0]
    previous[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const above = previous[j]
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + cost)
      diagonal = above
    }
  }
  return previous[b.length]
}

function fuzzyScore(query: string, target: string) {
  const normalizedQuery = normalizeSearch(query)
  const normalizedTarget = normalizeSearch(target)
  if (!normalizedQuery || !normalizedTarget) return 0
  if (normalizedTarget.includes(normalizedQuery)) return normalizedQuery.length / normalizedTarget.length + 1
  const queryTokens = normalizedQuery.split(/\s+/)
  const targetTokens = normalizedTarget.split(/\s+/)
  let total = 0
  for (const queryToken of queryTokens) {
    let best = 0
    for (const targetToken of targetTokens) {
      if (targetToken === queryToken) best = Math.max(best, 1)
      else if (targetToken.includes(queryToken)) best = Math.max(best, 0.7)
      else if (queryToken.includes(targetToken)) best = Math.max(best, 0.5)
      else {
        const distance = levenshtein(queryToken, targetToken)
        const maxLength = Math.max(queryToken.length, targetToken.length)
        if (maxLength && distance <= 2 && distance / maxLength <= 0.5) best = Math.max(best, 0.3 * (1 - distance / maxLength))
      }
    }
    total += best
  }
  return total / queryTokens.length
}

const THEME_KEY = 'lanis_admin_theme'
const THEME_EVENT = 'lanis-admin-theme-change'

function readDarkMode() {
  if (typeof window === 'undefined') return false
  const saved = window.localStorage.getItem(THEME_KEY)
  const dark = saved === 'dark' || (saved === null && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  return dark
}

function ThemeToggle() {
  const [dark, setDark] = useState(readDarkMode)

  useEffect(() => {
    const sync = () => setDark(document.documentElement.classList.contains('dark'))
    window.addEventListener(THEME_EVENT, sync)
    return () => window.removeEventListener(THEME_EVENT, sync)
  }, [])

  function toggle() {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    window.localStorage.setItem(THEME_KEY, next ? 'dark' : 'light')
    setDark(next)
    window.dispatchEvent(new Event(THEME_EVENT))
  }

  return <button type="button" onClick={toggle} aria-label={dark ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren'} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-surface-500 transition-colors hover:bg-surface-100 hover:text-surface-800 dark:text-surface-400 dark:hover:bg-surface-800 dark:hover:text-surface-100">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
}

function MobileNav() {
  const [route, setRoute] = useState<RouteState>(parseRoute)
  const nav: Array<{ page: Page; label: string; icon: typeof LayoutDashboard }> = [{ page: 'overview', label: 'Übersicht', icon: LayoutDashboard }, { page: 'analytics', label: 'Analytics', icon: BarChart3 }, { page: 'audit', label: 'Audit', icon: ScrollText }, { page: 'users', label: 'Konten', icon: Users }, { page: 'schools', label: 'Schulen', icon: SchoolIcon }, { page: 'uptime', label: 'Uptime', icon: HeartPulse }, { page: 'feedback', label: 'Feedback', icon: MessageSquareText }]

  useEffect(() => {
    const handler = () => setRoute(parseRoute())
    window.addEventListener('hashchange', handler)
    window.addEventListener('popstate', handler)
    return () => { window.removeEventListener('hashchange', handler); window.removeEventListener('popstate', handler) }
  }, [])

  const activePage = route.page === 'user' ? 'users' : route.page === 'school' ? 'schools' : route.page
  return <nav aria-label="Hauptnavigation" className="mobile-nav fixed inset-x-0 bottom-0 z-30 flex border-t border-surface-200 bg-white/95 px-2 pt-2 backdrop-blur dark:border-surface-800 dark:bg-surface-900/95 md:hidden">{nav.map(({ page, label, icon: NavIcon }) => <button key={page} type="button" aria-current={activePage === page ? 'page' : undefined} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg px-1 py-1 text-[10px] font-medium transition-colors ${activePage === page ? 'text-primary-700 dark:text-primary-300' : 'text-surface-500 hover:bg-surface-100 hover:text-surface-800 dark:text-surface-400 dark:hover:bg-surface-800 dark:hover:text-surface-200'}`} onClick={() => { window.location.hash = page }}><NavIcon size={17} /><span className="truncate">{label}</span></button>)}</nav>
}

function Logo() {
  const showMobileNav = typeof window !== 'undefined' && Boolean(window.sessionStorage.getItem(TOKEN_KEY))
  return <><div className="flex items-center gap-2.5 text-surface-900 dark:text-white"><img src="/lanis-logo.png" alt="LANIS" className="h-9 w-9 rounded-xl" /><span><strong className="block text-sm tracking-[.14em]">LANIS</strong><small className="block text-[9px] text-surface-500">Admin Portal</small></span><span className="ml-auto"><ThemeToggle /></span></div>{showMobileNav && <MobileNav />}</>
}

type LoginSchool = { id: string; name: string; location: string; district: string }

const LAST_SCHOOL_KEY = 'lanis_admin_last_school'

function schoolLabel(school: LoginSchool) {
  return `${school.name}${school.location ? ` · ${school.location}` : ''}`
}

function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [schoolId, setSchoolId] = useState('')
  const [schoolQuery, setSchoolQuery] = useState('')
  const [schools, setSchools] = useState<LoginSchool[]>([])
  const [schoolOpen, setSchoolOpen] = useState(false)
  const [schoolLoading, setSchoolLoading] = useState(true)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const schoolInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(LAST_SCHOOL_KEY) || 'null') as LoginSchool | null
      if (saved?.id && saved.name) {
        setSchoolId(saved.id)
        setSchoolQuery(schoolLabel(saved))
      }
    } catch {
      window.localStorage.removeItem(LAST_SCHOOL_KEY)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void getSchools(controller.signal).then((result) => {
      const flattened = result.districts.flatMap((district) => district.schools.map((school) => ({ ...school, district: district.name })))
      setSchools(flattened)
      setSchoolLoading(false)
    }).catch(() => {
      if (!controller.signal.aborted) setSchoolLoading(false)
    })
    return () => controller.abort()
  }, [])

  const query = normalizeSearch(schoolQuery)
  const schoolResults = query.length >= 2 ? schools.map((school) => ({ school, score: Math.max(fuzzyScore(query, school.name), fuzzyScore(query, school.location), fuzzyScore(query, school.district), fuzzyScore(query, school.id)) })).filter((result) => result.score > 0).sort((a, b) => b.score - a.score).slice(0, 50).map((result) => result.school) : []

  function selectSchool(school: LoginSchool) {
    setSchoolId(school.id)
    setSchoolQuery(schoolLabel(school))
    setSchoolOpen(false)
    window.localStorage.setItem(LAST_SCHOOL_KEY, JSON.stringify(school))
    schoolInputRef.current?.blur()
  }

  function changeSchool(value: string) {
    setSchoolQuery(value)
    setSchoolId('')
    setSchoolOpen(true)
    if (error) setError('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!schoolId) {
      setSchoolOpen(true)
      setError('Bitte wähle eine Schule aus der Liste aus.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await login(schoolId.trim(), username.trim(), password)
      onLogin(result.access_token)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Anmeldung fehlgeschlagen.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="flex min-h-screen items-center justify-center bg-surface-50 px-4 dark:bg-surface-950"><Card className="w-full max-w-md"><CardHeader className="space-y-5"><Logo /><div><p className="mb-2 text-xs font-medium uppercase tracking-wider text-primary-600">Admin Zugang</p><CardTitle className="text-2xl">Admin Portal</CardTitle><CardDescription className="mt-2">Anmeldung mit deinem Schulportal-Konto.</CardDescription></div></CardHeader><CardContent><form className="space-y-4" onSubmit={submit}><div className="relative"><label className="block text-sm font-medium text-surface-700 dark:text-surface-300" htmlFor="school-search">Schule suchen</label><Input ref={schoolInputRef} id="school-search" className="mt-1.5" value={schoolQuery} onChange={(event) => changeSchool(event.target.value)} onFocus={() => setSchoolOpen(schoolQuery.trim().length >= 2)} onBlur={() => window.setTimeout(() => setSchoolOpen(false), 120)} placeholder={schoolLoading ? 'Schulen werden geladen …' : 'Schulname oder Ort eingeben'} required autoComplete="off" />{schoolOpen && <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-surface-200 bg-white py-1 shadow-lg dark:border-surface-700 dark:bg-surface-900">{schoolLoading ? <p className="px-3 py-2 text-xs text-surface-500">Schulen werden geladen …</p> : schoolQuery.trim().length < 2 ? <p className="px-3 py-2 text-xs text-surface-500">Mindestens 2 Zeichen eingeben.</p> : schoolResults.length ? schoolResults.map((school) => <button key={school.id} type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-primary-50 dark:hover:bg-primary-950" onMouseDown={(event) => event.preventDefault()} onClick={() => selectSchool(school)}><span className="block font-medium text-surface-800 dark:text-surface-100">{school.name}</span><span className="block text-xs text-surface-500">{school.location || 'Hessen'}{school.district ? ` · ${school.district}` : ''} · {school.id}</span></button>) : <p className="px-3 py-2 text-xs text-surface-500">Keine Schule gefunden.</p>}</div>}</div><label className="block text-sm font-medium text-surface-700 dark:text-surface-300">Benutzername<Input className="mt-1.5" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="vorname.nachname" required autoComplete="username" /></label><label className="block text-sm font-medium text-surface-700 dark:text-surface-300">Passwort<Input className="mt-1.5" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Schulportal-Passwort" required autoComplete="current-password" /></label>{error && <div role="alert" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"><AlertCircle size={15} className="mt-0.5 shrink-0" />{error}</div>}<Button className="w-full" disabled={busy}>{busy ? 'Anmeldung wird geprüft …' : 'Anmelden'}</Button></form></CardContent></Card></main>
}

function Metric({ label, value, help, icon: Icon, tone = 'blue' }: { label: string; value: string; help: string; icon: typeof Users; tone?: 'blue' | 'green' | 'amber' }) {
  return <Card><CardContent className="relative overflow-hidden p-5"><div className={`mb-4 flex h-8 w-8 items-center justify-center rounded-lg ${tone === 'green' ? 'bg-emerald-50 text-emerald-600' : tone === 'amber' ? 'bg-amber-50 text-amber-600' : 'bg-primary-50 text-primary-600'}`}><Icon size={16} /></div><p className="text-xs text-surface-500">{label}</p><p className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">{value}</p><p className="mt-1 text-xs text-surface-400">{help}</p></CardContent></Card>
}

function UsageChart({ overview }: { overview: Overview | null }) {
  const points = overview?.login_series || []
  const max = Math.max(...points.map((point) => point.logins), 1)
  const visible = points.slice(-14)
  return <Card><CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle className="text-base">Nutzung im Zeitverlauf</CardTitle><CardDescription className="mt-1">Erfolgreiche Anmeldungen pro Tag</CardDescription></div><Badge variant="secondary"><span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-primary-600" />{overview?.range_days || 30} Tage</Badge></CardHeader><CardContent>{visible.length ? <div className="flex h-56 items-end gap-1.5 border-b border-surface-200 pb-7 pt-5 sm:gap-2 dark:border-surface-800">{visible.map((point, index) => <div key={point.day} className="group relative flex h-full min-w-0 flex-1 items-end justify-center"><div className={`w-full max-w-10 rounded-t-md transition-colors ${index === visible.length - 1 ? 'bg-primary-600' : 'bg-primary-200 group-hover:bg-primary-400 dark:bg-primary-900'}`} style={{ height: `${Math.max(3, (point.logins / max) * 100)}%` }} title={`${point.logins} Anmeldungen`} /><span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-surface-400">{index === 0 || index === visible.length - 1 ? date(point.day) : ''}</span></div>)}</div> : <div className="flex h-56 items-center justify-center text-center text-sm text-surface-500">Noch keine Anmeldungen im gewählten Zeitraum.</div>}<div className="mt-4 flex items-center justify-between text-xs text-surface-400"><span>{number(visible.reduce((total, point) => total + point.logins, 0))} erfolgreiche Anmeldungen</span><span>Letzte Aktualisierung: {date(overview?.generated_at, true)}</span></div></CardContent></Card>
}

function FitSchools({ schools }: { schools: SchoolUsage[] }) {
  const map = useMap()
  useEffect(() => {
    if (!schools.length) {
      map.setView([50.65, 8.7], 8)
      return
    }
    const bounds = latLngBounds(schools.map((school) => [school.latitude!, school.longitude!] as [number, number]))
    map.fitBounds(bounds.pad(0.18), { maxZoom: 12, animate: false })
  }, [map, schools])
  return null
}

function HessenMap({ schoolMap, onSchool }: { schoolMap: SchoolMap | null; onSchool: (schoolId: string) => void }) {
  const mappedSchools = (schoolMap?.schools || []).filter((school) => school.latitude !== null && school.longitude !== null)
  const maxUsers = Math.max(...mappedSchools.map((school) => school.known_users), 1)
  return <div className="relative overflow-hidden rounded-xl border border-surface-200 bg-surface-100 dark:border-surface-800 dark:bg-surface-800"><MapContainer center={[50.65, 8.7]} zoom={8} minZoom={7} maxZoom={18} scrollWheelZoom className="h-[330px] w-full sm:h-[390px]" aria-label="OpenStreetMap mit Schulen, die LANIS nutzen"><TileLayer attribution={'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'} url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><FitSchools schools={mappedSchools} />{mappedSchools.map((school) => <CircleMarker key={school.school_id} center={[school.latitude!, school.longitude!]} radius={7 + Math.min(10, (school.known_users / maxUsers) * 10)} pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#0891b2', fillOpacity: 0.9 }}><Popup><div className="min-w-[220px] space-y-2 py-0.5"><div><p className="text-sm font-semibold leading-snug text-surface-900">{school.name}</p><p className="mt-0.5 text-xs text-surface-500">{school.location || 'Hessen'} · Schul-ID {school.school_id}</p></div><div className="grid grid-cols-2 gap-x-4 gap-y-1 border-y border-surface-100 py-2 text-xs"><span className="text-surface-500">Konten</span><strong className="text-right text-surface-800">{number(school.known_users)}</strong><span className="text-surface-500">Aktiv (7 Tage)</span><strong className="text-right text-surface-800">{number(school.active_users_7d)}</strong><span className="text-surface-500">Anmeldungen</span><strong className="text-right text-surface-800">{number(school.logins)}</strong></div><button className="text-xs font-medium text-primary-700 hover:underline" onClick={() => onSchool(school.school_id)}>Schule öffnen →</button></div></Popup></CircleMarker>)}</MapContainer>{!mappedSchools.length && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/70 text-center dark:bg-surface-950/70"><MapPinned size={22} className="text-surface-400" /><p className="text-sm font-medium text-surface-700 dark:text-surface-200">Noch keine Kartenkoordinaten</p><p className="max-w-xs text-xs text-surface-500">Nutzungsdaten sind verfügbar, sobald Schulen im Verzeichnis verortet wurden.</p></div>}<div className="absolute bottom-3 left-3 z-[1000] flex items-center gap-2 rounded-lg border border-surface-200 bg-white/95 px-2.5 py-1.5 text-[11px] text-surface-600 shadow-sm dark:border-surface-700 dark:bg-surface-900/95 dark:text-surface-300"><span className="h-2 w-2 rounded-full bg-primary-600" />Punktgröße = bekannte Konten</div></div>
}

function SchoolList({ schoolMap, onSchool }: { schoolMap: SchoolMap | null; onSchool: (schoolId: string) => void }) {
  const schools = schoolMap?.schools || []
  return <div className="space-y-1">{schools.slice(0, 7).map((school, index) => <button key={school.school_id} className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-surface-50 dark:hover:bg-surface-800" onClick={() => onSchool(school.school_id)}><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-100 text-xs font-medium text-surface-500 dark:bg-surface-800">{index + 1}</span><span className="min-w-0 flex-1"><strong className="block truncate text-xs font-medium text-surface-800 dark:text-surface-200">{school.name}</strong><small className="block truncate text-[11px] text-surface-400">{school.location || 'Hessen'}</small></span><span className="text-right"><strong className="block text-xs font-semibold text-surface-800 dark:text-surface-200">{number(school.known_users)}</strong><small className="text-[10px] text-surface-400">Konten</small></span></button>)}{!schools.length && <p className="px-2 py-8 text-center text-xs text-surface-500">Noch keine Schulnutzungsdaten.</p>}</div>
}

function OverviewPage({ overview, schoolMap, onSchool }: { overview: Overview | null; schoolMap: SchoolMap | null; onSchool: (schoolId: string) => void }) {
  const summary = overview?.summary
  const activeSchools = schoolMap?.schools.filter((school) => school.active_users_7d > 0).length || 0
  return <div className="space-y-6"><div><p className="text-sm font-medium text-primary-600">Übersicht</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">Nutzung und Systemzustand</h1><p className="mt-1 text-sm text-surface-500">Die wichtigsten Signale aus den erfolgreichen LANIS-Anmeldungen.</p></div><div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"><Metric label="Konten insgesamt" value={number(summary?.total_users)} help={`${number(summary?.new_users_today)} neu seit gestern`} icon={Users} /><Metric label="Aktiv in 7 Tagen" value={number(summary?.active_users_7d)} help={`${number(summary?.active_users_24h)} in den letzten 24 Stunden`} icon={Activity} tone="green" /><Metric label="Aktive Schulen" value={number(activeSchools)} help={`${number(schoolMap?.summary.schools || summary?.unique_schools)} Schulen mit Konten`} icon={SchoolIcon} /><Metric label="Anmeldungen" value={number(summary?.login_count)} help={`${duration(summary?.total_active_seconds)} erfasste Aktivität`} icon={CheckCircle2} tone="amber" /></div><div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,.7fr)]"><UsageChart overview={overview} /><Card><CardHeader><CardTitle className="text-base">Laufzeit</CardTitle><CardDescription className="mt-1">Verbindung und Hintergrundverarbeitung</CardDescription></CardHeader><CardContent className="space-y-4"><div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"><CheckCircle2 size={18} /><div><p className="text-sm font-medium">API erreichbar</p><p className="text-xs opacity-75">{overview?.runtime.provider || 'Wird geprüft'}</p></div></div><div className="space-y-3 text-xs"><KeyValue label="Metriken erstellt" value={date(overview?.generated_at, true)} /><KeyValue label="Session-Cache" value={overview?.runtime.session_cache || '—'} />{overview?.runtime.queue && <KeyValue label="Warteschlange" value={`${overview.runtime.queue.pending_tasks} offen · ${overview.runtime.queue.active_tasks} aktiv`} />}</div></CardContent></Card></div><Card><CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle className="flex items-center gap-2 text-base"><MapPinned size={17} className="text-primary-600" />LANIS in Hessen</CardTitle><CardDescription className="mt-1">OpenStreetMap mit vollständigen Schulnamen. Punktgröße zeigt die Kontenzahl.</CardDescription></div><Badge variant="secondary">{number(schoolMap?.summary.mapped_schools)} verortet</Badge></CardHeader><CardContent><div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(250px,.65fr)]"><HessenMap schoolMap={schoolMap} onSchool={onSchool} /><div><div className="mb-2 flex items-center justify-between"><p className="text-xs font-medium text-surface-700 dark:text-surface-200">Größte Nutzung</p><Button variant="ghost" size="sm" onClick={() => onSchool('__all__')}>Alle Schulen<ChevronRight size={14} className="ml-1" /></Button></div><SchoolList schoolMap={schoolMap} onSchool={onSchool} /></div></div></CardContent></Card></div>
}

function UptimePeriodSummary({ summary }: { summary: UptimeStatus['summary'] | UptimeStatus['summary_windows']['90d'] }) {
  const days = summary.period_days || 90
  return <Card><CardContent className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"><div className="flex items-center gap-3"><div className="rounded-xl bg-primary-50 p-2.5 text-primary-600 dark:bg-primary-950 dark:text-primary-300"><HeartPulse size={19} /></div><div><p className="text-sm font-semibold text-surface-900 dark:text-surface-100">{days}-Tage-Übersicht</p><p className="mt-0.5 text-xs text-surface-500">Zeitgewichtete Verfügbarkeit · Abdeckung {'coverage_percent' in summary ? `${summary.coverage_percent}%` : '—'}.</p></div></div><div className="text-left sm:text-right"><p className="text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">{summary.uptime_percent === null ? '—' : `${summary.uptime_percent}%`}</p><p className="text-xs text-surface-500">{number(summary.available_checks)} von {number(summary.checks)} Checks erreichbar</p></div></CardContent></Card>
}

function UptimeFailureLog({ incidents, deliveries, alertConfigured }: { incidents: UptimeIncident[]; deliveries: UptimeStatus['alert_deliveries']; alertConfigured: boolean }) {
  const [component, setComponent] = useState('')
  const [state, setState] = useState('')
  const [period, setPeriod] = useState('90')
  const cutoff = Date.now() - Number(period) * 24 * 60 * 60 * 1000
  const visible = incidents.filter((incident) => { const started = Date.parse(incident.started_at); const ended = incident.resolved_at ? Date.parse(incident.resolved_at) : Date.now(); return (!component || incident.affected_features.includes(component)) && (!state || (state === 'open' ? !incident.resolved_at : Boolean(incident.resolved_at))) && started <= Date.now() && ended >= cutoff })
  return <>
    <Card><CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle className="text-base">Vorfälle</CardTitle><CardDescription className="mt-1">Zusammenhängende Störungen, bestätigt durch zwei fehlgeschlagene Versuche.</CardDescription></div><div className="flex flex-wrap gap-2"><Select className="w-36" value={component} onChange={(event) => setComponent(event.target.value)}><option value="">Alle Komponenten</option><option value="login">Anmeldung</option><option value="modules">Module</option></Select><Select className="w-32" value={state} onChange={(event) => setState(event.target.value)}><option value="">Alle Status</option><option value="open">Offen</option><option value="resolved">Behoben</option></Select><Select className="w-32" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="1">24 Stunden</option><option value="7">7 Tage</option><option value="30">30 Tage</option><option value="90">90 Tage</option></Select></div></CardHeader><CardContent className="p-0">{visible.length ? <Table className="min-w-[640px]"><TableHeader><TableRow><TableHead>Beginn</TableHead><TableHead>Status</TableHead><TableHead>Dauer</TableHead><TableHead>Bestätigte Checks</TableHead><TableHead>Betroffene Komponenten</TableHead></TableRow></TableHeader><TableBody>{visible.map((incident) => <TableRow key={incident.started_at}><TableCell className="text-xs text-surface-500">{date(incident.started_at, true)}{incident.resolved_at && <span className="block">bis {date(incident.resolved_at, true)}</span>}</TableCell><TableCell><Badge variant={uptimeStatusVariant(incident.status)}>{incident.resolved_at ? 'Behoben' : uptimeStatusLabel(incident.status)}</Badge></TableCell><TableCell className="font-mono text-xs">{duration(incident.duration_seconds ?? (incident.resolved_at ? null : Math.max(0, (Date.now() - Date.parse(incident.started_at)) / 1000)))}</TableCell><TableCell className="font-mono text-xs">{incident.checks}</TableCell><TableCell className="text-xs text-surface-500">{incident.affected_features.map((name) => uptimeFeatureLabel(name as UptimeFeature['name'])).join(', ') || '—'}{incident.error ? <span className="ml-2 font-mono text-red-600">{incident.error}</span> : null}</TableCell></TableRow>)}</TableBody></Table> : <div className="p-10 text-center text-sm text-surface-500">Keine passenden Vorfälle im gewählten Zeitraum.</div>}</CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">Discord-Benachrichtigungen</CardTitle><CardDescription className="mt-1">{alertConfigured ? 'Letzte Zustellversuche für Incident- und Recovery-Meldungen.' : 'Kein Discord-Webhook konfiguriert.'}</CardDescription></CardHeader><CardContent className="p-0">{deliveries.length ? <Table><TableHeader><TableRow><TableHead>Zeitpunkt</TableHead><TableHead>Übergang</TableHead><TableHead>Ergebnis</TableHead><TableHead>Fehlercode</TableHead></TableRow></TableHeader><TableBody>{deliveries.map((item, index) => <TableRow key={`${item.created_at}-${index}`}><TableCell className="text-xs text-surface-500">{date(item.created_at, true)}</TableCell><TableCell className="text-xs">{item.transition === 'recovery' ? 'Wiederherstellung' : 'Incident'}</TableCell><TableCell><Badge variant={item.outcome === 'delivered' ? 'success' : 'warning'}>{item.outcome === 'delivered' ? 'Zugestellt' : 'Fehlgeschlagen'}</Badge></TableCell><TableCell className="font-mono text-xs text-red-600">{item.error_code || '—'}</TableCell></TableRow>)}</TableBody></Table> : <p className="p-6 text-sm text-surface-500">Noch keine Benachrichtigungen gesendet.</p>}</CardContent></Card>
  </>
}

function UptimePage({ uptime, loading, checking, error, onCheck }: { uptime: UptimeStatus | null; loading: boolean; checking: boolean; error: string; onCheck: () => void }) {
  const [period, setPeriod] = useState<'24h' | '7d' | '30d' | '90d'>('90d')
  if (!uptime) {
    if (loading) return <div className="flex min-h-[420px] items-center justify-center text-sm text-surface-500"><RefreshCw size={16} className="mr-2 animate-spin" />Uptime-Daten werden geladen …</div>
    return <Card><CardContent className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-center"><AlertCircle size={24} className="text-red-400" /><p className="text-sm font-medium text-surface-700">{error || 'Uptime-Daten konnten nicht geladen werden.'}</p><Button variant="outline" size="sm" onClick={onCheck}>Erneut prüfen</Button></CardContent></Card>
  }

  const { current, history } = uptime
  const summary: UptimeStatus['summary_windows']['90d'] = uptime.summary_windows?.[period] || { ...uptime.summary, coverage_percent: 0, latency: { overall: { median: null, p95: null }, features: {} } }
  const features = current.features || []
  const successfulFeatures = features.filter((feature) => feature.status === 'up').length
  const daily = uptime.daily || []
  const bars = uptimeDayGrid(daily)
  return <div className="space-y-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-medium text-primary-600">Uptime</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">Schulportal-Verfügbarkeit · {period === '24h' ? '24 Stunden' : period === '7d' ? '7 Tage' : period === '30d' ? '30 Tage' : '90 Tage'}</h1><p className="mt-1 text-sm text-surface-500">Authentifizierte Checks von Anmeldung und Schulportal-Modulen mit 90-Tage-Übersicht.</p></div><Button onClick={onCheck} disabled={checking}><RefreshCw size={15} className={`mr-2 ${checking ? 'animate-spin' : ''}`} />{checking ? 'Prüfung läuft …' : 'Jetzt prüfen'}</Button></div>{error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={16} />{error}</div>}<div className={`rounded-2xl border p-5 ${uptimeStatusClasses(current.status)}`}><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div className="flex items-center gap-3"><HeartPulse size={25} /><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{uptimeStatusLabel(current.status)}</h2><Badge variant={uptimeStatusVariant(current.status)}>{current.status === 'up' ? 'Alle Tests OK' : current.status === 'degraded' ? 'Teilweise' : current.status === 'down' ? 'Fehler' : current.status === 'not_configured' ? 'Konfiguration fehlt' : 'Wartet'}</Badge></div><p className="mt-1 text-xs opacity-75">{current.checked_at ? `Letzter Check ${date(current.checked_at, true)}` : 'Der erste automatische Check steht noch aus.'}</p></div></div><div className="grid grid-cols-2 gap-x-8 gap-y-2 text-right text-xs"><KeyValue label="Antwortzeit" value={current.latency_ms === null ? '—' : `${current.latency_ms} ms`} /><KeyValue label="Feature-Checks" value={features.length ? `${successfulFeatures}/${features.length} OK` : '—'} /></div></div></div><div className="flex flex-wrap items-center gap-2">{([ ['24h', '24 Stunden'], ['7d', '7 Tage'], ['30d', '30 Tage'], ['90d', '90 Tage'] ] as const).map(([key, label]) => <Button key={key} size="sm" variant={period === key ? 'default' : 'outline'} onClick={() => setPeriod(key)}>{label}</Button>)}<span className="ml-2 text-xs text-surface-500">Median {summary.latency?.overall.median ?? '—'} ms · p95 {summary.latency?.overall.p95 ?? '—'} ms</span></div><UptimePeriodSummary summary={summary} /><Card><CardHeader><CardTitle className="text-base">Feature-Checks</CardTitle><CardDescription className="mt-1">Der Monitor meldet sich an und öffnet jedes verfügbare Modul.</CardDescription></CardHeader><CardContent>{features.length ? <div className="grid gap-3 sm:grid-cols-2">{features.map((feature) => <div key={feature.name} className="flex items-start justify-between gap-3 rounded-xl border border-surface-200 p-3 dark:border-surface-800"><div className="flex min-w-0 items-start gap-3"><div className="mt-0.5 rounded-lg bg-primary-50 p-2 text-primary-600 dark:bg-primary-950 dark:text-primary-300">{feature.name === 'login' ? <ShieldCheck size={16} /> : <Activity size={16} />}</div><div className="min-w-0"><p className="text-sm font-medium text-surface-800 dark:text-surface-200">{uptimeFeatureLabel(feature.name)}</p><p className="mt-1 text-xs text-surface-500">{feature.name === 'modules' && feature.module_count !== null && feature.module_count !== undefined ? `${feature.opened_count || 0} von ${feature.module_count} geöffnet` : 'Monitor-Konto erfolgreich geprüft'}{feature.latency_ms === null ? '' : ` · ${feature.latency_ms} ms`}{summary.latency.features[feature.name]?.p95 == null ? '' : ` · p95 ${summary.latency.features[feature.name].p95} ms`}</p>{feature.error && <p className="mt-1 font-mono text-[10px] text-red-600 dark:text-red-300">{feature.error}</p>}</div></div><Badge variant={uptimeFeatureStatusVariant(feature.status)}>{uptimeFeatureStatusLabel(feature.status)}</Badge></div>)}</div> : <p className="text-sm text-surface-500">{uptime.configured ? 'Noch kein Feature-Check ausgeführt.' : 'Für Feature-Checks müssen Monitor-Zugangsdaten serverseitig konfiguriert werden.'}</p>}</CardContent></Card><div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"><Metric label={`Uptime (${period})`} value={summary.uptime_percent === null ? '—' : `${summary.uptime_percent}%`} help={`${number(summary.available_checks)} von ${number(summary.checks)} Checks erreichbar`} icon={HeartPulse} tone="green" /><Metric label="Fehlgeschlagene Checks" value={number(summary.failed_checks)} help={`In den letzten ${summary.period_days || 90} Tagen`} icon={AlertCircle} tone="amber" /><Metric label="Checks" value={number(summary.checks)} help={`Alle ${intervalLabel(uptime.schedule.interval_seconds)}`} icon={CheckCircle2} /><Metric label="Zeitüberschreitung" value={`${uptime.schedule.timeout_seconds} Sek.`} help="Maximale Wartezeit pro Check" icon={Activity} /></div><div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,.7fr)]"><Card><CardHeader><CardTitle className="text-base">Tagesübersicht</CardTitle><CardDescription className="mt-1">90 Tage · grün = kein Incident, rot = Incident</CardDescription></CardHeader><CardContent>{bars.length ? <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">{bars.map((day) => <div key={day.day} className={`aspect-square rounded-sm ${day.status === 'up' ? 'bg-emerald-500' : day.status === 'down' ? 'bg-red-500' : day.status === 'degraded' ? 'bg-amber-400' : 'bg-surface-200 dark:bg-surface-700'}`} title={`${date(day.day)} · ${day.status === 'unknown' ? 'Keine Daten' : day.status === 'up' ? 'Kein Incident' : day.status === 'down' ? 'Incident' : 'Teilweise beeinträchtigt'}${day.checks ? ` · ${day.uptime_percent}% · ${day.available_checks}/${day.checks} Checks` : ''}`} />)}</div> : <div className="flex h-16 items-center justify-center text-sm text-surface-500">Noch keine Checks gespeichert.</div>}<div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-surface-400"><div className="flex items-center gap-3"><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />Kein Incident</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-red-500" />Incident</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-surface-200 dark:bg-surface-700" />Keine Daten</span></div><span>{bars.length ? `${date(bars[0].day)} – ${date(bars[bars.length - 1].day)}` : '—'}</span></div></CardContent></Card><Card><CardHeader><CardTitle className="text-base">Monitor-Konfiguration</CardTitle><CardDescription className="mt-1">Zugangsdaten werden ausschließlich serverseitig aus der Umgebung gelesen.</CardDescription></CardHeader><CardContent className="space-y-3 text-xs"><KeyValue label="Monitor-Konto" value={uptime.configured ? 'Konfiguriert' : 'Nicht konfiguriert'} /><KeyValue label="Regelintervall" value={intervalLabel(uptime.schedule.interval_seconds)} /><KeyValue label="Bei aktivem Vorfall" value={`alle ${uptime.schedule.incident_interval_seconds} Sek.`} /><KeyValue label="Timeout" value={`${uptime.schedule.timeout_seconds} Sekunden`} /><div className="border-t border-surface-100 pt-3 dark:border-surface-800"><p className="mb-1 text-surface-500">Ziel</p><code className="block break-all rounded-lg bg-surface-50 p-2 font-mono text-[10px] text-surface-600 dark:bg-surface-800 dark:text-surface-300">{uptime.url}</code></div>{current.error && <div className="border-t border-surface-100 pt-3 text-red-600 dark:border-surface-800 dark:text-red-300"><p className="text-surface-500">Letzter Fehler</p><p className="mt-1 font-mono">{current.error}</p></div>}</CardContent></Card></div><Card><CardHeader><CardTitle className="text-base">Letzte Checks</CardTitle><CardDescription className="mt-1">Technische Details für die Fehlersuche</CardDescription></CardHeader><CardContent className="p-0">{history.length ? <Table className="min-w-[600px]"><TableHeader><TableRow><TableHead>Zeitpunkt</TableHead><TableHead>Status</TableHead><TableHead>HTTP</TableHead><TableHead>Antwortzeit</TableHead><TableHead>Fehler</TableHead></TableRow></TableHeader><TableBody>{history.slice(0, 12).map((check) => <TableRow key={`${check.checked_at}-${check.status}`}><TableCell className="text-xs text-surface-500">{date(check.checked_at, true)}</TableCell><TableCell><Badge variant={uptimeStatusVariant(check.status)}>{uptimeStatusLabel(check.status)}</Badge></TableCell><TableCell className="font-mono text-xs">{check.status_code || '—'}</TableCell><TableCell className="font-mono text-xs">{check.latency_ms === null ? '—' : `${check.latency_ms} ms`}</TableCell><TableCell className="font-mono text-xs text-surface-500">{check.error || '—'}</TableCell></TableRow>)}</TableBody></Table> : <div className="p-10 text-center text-sm text-surface-500">Noch keine Checks gespeichert.</div>}</CardContent></Card><UptimeFailureLog incidents={uptime.incidents || []} deliveries={uptime.alert_deliveries || []} alertConfigured={uptime.alert_configured} /></div>
}

function KeyValue({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-3"><span className="shrink-0 text-surface-500">{label}</span><strong className="min-w-0 break-words text-right font-medium text-surface-800 dark:text-surface-200">{value}</strong></div>
}

function UsersPage({ users, loading, search, setSearch, state, setState, onUser }: { users: AdminUser[]; loading: boolean; search: string; setSearch: (value: string) => void; state: string; setState: (value: string) => void; onUser: (user: AdminUser) => void }) {
  return <div className="space-y-6"><div><p className="text-sm font-medium text-primary-600">Konten</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">Nutzer untersuchen</h1><p className="mt-1 text-sm text-surface-500">Jedes Konto, das sich erfolgreich bei LANIS angemeldet hat.</p></div><Card><CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle className="text-base">Kontenverzeichnis</CardTitle><CardDescription className="mt-1">{users.length} Ergebnisse in dieser Ansicht</CardDescription></div><div className="flex w-full gap-2 sm:w-auto"><div className="relative min-w-0 flex-1 sm:w-72"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, Benutzername …" /></div><Select className="w-40" value={state} onChange={(event) => setState(event.target.value)}><option value="">Alle Status</option><option value="active">Aktiv</option><option value="inactive">Inaktiv</option><option value="dormant">Ruhend</option></Select></div></CardHeader><Separator /><CardContent className="p-0">{loading ? <div className="flex h-56 items-center justify-center text-sm text-surface-500"><RefreshCw size={16} className="mr-2 animate-spin" />Konten werden geladen …</div> : users.length ? <Table className="min-w-[640px]"><TableHeader><TableRow><TableHead>Konto</TableHead><TableHead>Schule</TableHead><TableHead>Status</TableHead><TableHead>Letzte Aktivität</TableHead><TableHead>Anmeldungen</TableHead><TableHead /></TableRow></TableHeader><TableBody>{users.map((user) => <TableRow key={user.user_id} className="cursor-pointer" onClick={() => onUser(user)} onKeyDown={(event) => { if (event.key === 'Enter') onUser(user) }} tabIndex={0}><TableCell><div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 text-xs font-semibold text-primary-700">{(user.display_name || user.username).slice(0, 1).toUpperCase()}</span><span><strong className="block text-xs font-medium text-surface-800 dark:text-surface-200">{user.display_name || user.username}</strong><small className="mt-0.5 block text-[11px] text-surface-400">{user.email || user.username}</small></span></div></TableCell><TableCell><span className="font-mono text-xs text-surface-500">{user.school_id}</span></TableCell><TableCell><Badge variant={statusVariant(user.activity_state)}><span className={`mr-1.5 h-1.5 w-1.5 rounded-full ${user.activity_state === 'active' ? 'bg-emerald-500' : user.activity_state === 'inactive' ? 'bg-amber-500' : 'bg-surface-400'}`} />{statusLabel(user.activity_state)}</Badge></TableCell><TableCell className="text-xs text-surface-500">{date(user.last_seen, true)}</TableCell><TableCell className="font-mono text-xs text-surface-700 dark:text-surface-300">{number(user.login_count)}</TableCell><TableCell><ChevronRight size={15} className="text-surface-400" /></TableCell></TableRow>)}</TableBody></Table> : <div className="flex h-56 flex-col items-center justify-center gap-1 text-center"><Users size={22} className="text-surface-300" /><p className="text-sm font-medium text-surface-600">Keine Konten gefunden</p><p className="text-xs text-surface-400">Ändere die Suche oder den Statusfilter.</p></div>}</CardContent></Card></div>
}

function SchoolsPage({ schoolMap, onSchool }: { schoolMap: SchoolMap | null; onSchool: (schoolId: string) => void }) {
  const schools = schoolMap?.schools || []
  return <div className="space-y-6"><div><p className="text-sm font-medium text-primary-600">Schulen</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">LANIS in Hessen</h1><p className="mt-1 text-sm text-surface-500">Schulnutzung und Aktivität nach Standort.</p></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4"><Metric label="Schulen mit Konten" value={number(schoolMap?.summary.schools)} help="Mindestens eine erfolgreiche Anmeldung" icon={SchoolIcon} /><Metric label="Aktiv in 7 Tagen" value={number(schoolMap?.summary.active_users_7d)} help="Nutzer an allen Schulen" icon={Activity} tone="green" /><Metric label="Verortet" value={number(schoolMap?.summary.mapped_schools)} help="Mit Kartenkoordinaten" icon={MapPinned} tone="amber" /></div><Card><CardHeader><CardTitle className="text-base">Schulranking</CardTitle><CardDescription>Nach bekannten Konten sortiert</CardDescription></CardHeader><CardContent className="p-0"><Table className="min-w-[640px]"><TableHeader><TableRow><TableHead>Schule</TableHead><TableHead>Ort</TableHead><TableHead>Konten</TableHead><TableHead>Aktiv (7 Tage)</TableHead><TableHead>Anmeldungen</TableHead><TableHead /></TableRow></TableHeader><TableBody>{schools.map((school) => <TableRow key={school.school_id} className="cursor-pointer" onClick={() => onSchool(school.school_id)}><TableCell><strong className="text-xs font-medium text-surface-800 dark:text-surface-200">{school.name}</strong><small className="mt-0.5 block font-mono text-[10px] text-surface-400">{school.school_id}</small></TableCell><TableCell className="text-xs text-surface-500">{school.location || '—'}</TableCell><TableCell className="font-mono text-xs">{number(school.known_users)}</TableCell><TableCell className="font-mono text-xs">{number(school.active_users_7d)}</TableCell><TableCell className="font-mono text-xs">{number(school.logins)}</TableCell><TableCell><ChevronRight size={15} className="text-surface-400" /></TableCell></TableRow>)}</TableBody></Table>{!schools.length && <div className="p-10 text-center text-sm text-surface-500">Noch keine Schulnutzungsdaten.</div>}</CardContent></Card></div>
}

function SystemPage({ overview }: { overview: Overview | null }) {
  return <div className="space-y-6"><div><p className="text-sm font-medium text-primary-600">System</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">Laufzeit und Definitionen</h1><p className="mt-1 text-sm text-surface-500">Technische Informationen, die bei der Einordnung der Zahlen helfen.</p></div><div className="grid gap-4 lg:grid-cols-2"><Card><CardHeader><CardTitle className="text-base">Laufzeit</CardTitle></CardHeader><CardContent className="space-y-4"><KeyValue label="Datenanbieter" value={overview?.runtime.provider || '—'} /><KeyValue label="Session-Cache" value={overview?.runtime.session_cache || '—'} /><KeyValue label="Metriken erstellt" value={date(overview?.generated_at, true)} />{overview?.runtime.queue && <KeyValue label="Queue" value={`${overview.runtime.queue.pending_tasks} offen · ${overview.runtime.queue.active_tasks} aktiv · ${overview.runtime.queue.completed_tasks} erledigt`} />}</CardContent></Card><Card><CardHeader><CardTitle className="text-base">Definitionen</CardTitle></CardHeader><CardContent className="space-y-4 text-sm text-surface-600 dark:text-surface-300"><div><p className="font-medium text-surface-800 dark:text-surface-100">Aktive Zeit</p><p className="mt-1 text-xs leading-relaxed">{overview?.definitions.active_time || 'Nicht verfügbar'}</p></div><Separator /><div><p className="font-medium text-surface-800 dark:text-surface-100">Aktivitätsstatus</p><p className="mt-1 text-xs leading-relaxed">{overview?.definitions.active_state || 'Nicht verfügbar'}</p></div></CardContent></Card></div></div>
}

function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button variant="ghost" size="sm" className="-ml-3" onClick={onClick}><ArrowLeft size={15} className="mr-2" />{label}</Button>
}

function DetailPageState({ loading, error, onBack }: { loading: boolean; error: string; onBack: () => void }) {
  if (loading) return <div className="flex min-h-[420px] items-center justify-center text-sm text-surface-500"><RefreshCw size={16} className="mr-2 animate-spin" />Details werden geladen …</div>
  return <Card><CardContent className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-center"><AlertCircle size={24} className="text-red-400" /><p className="text-sm font-medium text-surface-700">{error || 'Details konnten nicht geladen werden.'}</p><Button variant="outline" size="sm" onClick={onBack}>Zurück</Button></CardContent></Card>
}

function SchoolDetailPage({ detail, loading, error, onBack, onUser }: { detail: SchoolDetail | null; loading: boolean; error: string; onBack: () => void; onUser: (user: AdminUser) => void }) {
  if (!detail) return <DetailPageState loading={loading} error={error} onBack={onBack} />
  const { school, stats, users } = detail
  const osmUrl = school.latitude !== null && school.longitude !== null ? `https://www.openstreetmap.org/?mlat=${school.latitude}&mlon=${school.longitude}#map=17/${school.latitude}/${school.longitude}` : null
  return <div className="space-y-6"><BackButton label="Zurück zu Schulen" onClick={onBack} /><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><p className="text-sm font-medium text-primary-600">Schule</p><h1 className="mt-1 max-w-3xl text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">{school.name}</h1><p className="mt-1 text-sm text-surface-500">{school.location || 'Hessen'}{school.district ? ` · ${school.district}` : ''}</p></div><Badge variant="secondary">Schul-ID {school.school_id}</Badge></div><div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"><Metric label="Konten" value={number(stats.known_users)} help="Erfolgreich eingeloggte Nutzer" icon={Users} /><Metric label="Aktiv in 7 Tagen" value={number(stats.active_users_7d)} help={`${number(stats.active_users_24h)} heute aktiv`} icon={Activity} tone="green" /><Metric label="Anmeldungen" value={number(stats.logins)} help={`${number(stats.sessions)} erfasste Sitzungen`} icon={CheckCircle2} tone="amber" /><Metric label="Aktivzeit" value={duration(stats.total_active_seconds)} help="Gesamte gemessene Aktivität" icon={CalendarDays} /></div><div className="grid gap-4 lg:grid-cols-2"><Card><CardHeader><CardTitle className="text-base">Schulprofil</CardTitle><CardDescription>Öffentliche Angaben aus dem Schulverzeichnis</CardDescription></CardHeader><CardContent className="space-y-4"><KeyValue label="Schulname" value={school.name} /><KeyValue label="Ort" value={school.location || 'Nicht hinterlegt'} /><KeyValue label="Schulbezirk" value={school.district || 'Nicht hinterlegt'} /><KeyValue label="Erstes Konto" value={date(stats.first_login, true)} /><KeyValue label="Letzte Aktivität" value={date(stats.last_activity, true)} />{osmUrl && <a className="inline-flex items-center gap-2 text-xs font-medium text-primary-700 hover:underline" href={osmUrl} target="_blank" rel="noreferrer"><Globe2 size={14} />Auf OpenStreetMap ansehen</a>}<p className="text-[11px] text-surface-400">{detail.coordinate_note}</p></CardContent></Card><Card><CardHeader><CardTitle className="text-base">Aktivität</CardTitle><CardDescription>Aktuelle Nutzung an diesem Standort</CardDescription></CardHeader><CardContent className="space-y-4"><div><div className="mb-1.5 flex justify-between text-xs"><span className="text-surface-500">Aktiv in 7 Tagen</span><strong>{number(stats.active_users_7d)} / {number(stats.known_users)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-surface-100"><div className="h-full rounded-full bg-primary-600" style={{ width: `${stats.known_users ? Math.min(100, (stats.active_users_7d / stats.known_users) * 100) : 0}%` }} /></div></div><div className="grid grid-cols-2 gap-4 border-t border-surface-100 pt-4 text-xs dark:border-surface-800"><KeyValue label="Aktiv heute" value={number(stats.active_users_24h)} /><KeyValue label="Aktiv im Zeitraum" value={number(stats.active_users_7d)} /><KeyValue label="Sitzungen" value={number(stats.sessions)} /><KeyValue label="Anmeldungen" value={number(stats.logins)} /></div></CardContent></Card></div><Card><CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle className="text-base">Konten dieser Schule</CardTitle><CardDescription className="mt-1">Alle Nutzer mit erfolgreicher Anmeldung an dieser Schule</CardDescription></div><Badge variant="secondary">{number(users.length)} Nutzer</Badge></CardHeader><CardContent className="p-0">{users.length ? <Table className="min-w-[590px]"><TableHeader><TableRow><TableHead>Konto</TableHead><TableHead>Status</TableHead><TableHead>Letzte Aktivität</TableHead><TableHead>Anmeldungen</TableHead><TableHead /></TableRow></TableHeader><TableBody>{users.map((user) => <TableRow key={user.user_id} className="cursor-pointer" onClick={() => onUser(user)} onKeyDown={(event) => { if (event.key === 'Enter') onUser(user) }} tabIndex={0}><TableCell><div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 text-xs font-semibold text-primary-700">{(user.display_name || user.username).slice(0, 1).toUpperCase()}</span><span><strong className="block text-xs font-medium text-surface-800 dark:text-surface-200">{user.display_name || user.username}</strong><small className="mt-0.5 block font-mono text-[10px] text-surface-400">{user.username}</small></span></div></TableCell><TableCell><Badge variant={statusVariant(user.activity_state)}>{statusLabel(user.activity_state)}</Badge></TableCell><TableCell className="text-xs text-surface-500">{date(user.last_seen, true)}</TableCell><TableCell className="font-mono text-xs">{number(user.login_count)}</TableCell><TableCell><ChevronRight size={15} className="text-surface-400" /></TableCell></TableRow>)}</TableBody></Table> : <div className="p-10 text-center text-sm text-surface-500">Noch keine Nutzer für diese Schule.</div>}</CardContent></Card></div>
}

function UserDetailPage({ detail, loading, error, token, onBack }: { detail: UserDetail | null; loading: boolean; error: string; token: string; onBack: () => void }) {
  const [showStepUp, setShowStepUpState] = useState(false)
  const [adminPassword, setAdminPassword] = useState('')
  const [revealed, setRevealed] = useState<string | null>(null)
  const [revealError, setRevealError] = useState('')
  const [busy, setBusy] = useState(false)

  function setShowStepUp(value: boolean) {
    if (value && getStepUpToken(token)) {
      void revealWithCachedStepUp()
      return
    }
    setShowStepUpState(value)
  }

  useEffect(() => {
    if (!revealed) return
    const timeout = window.setTimeout(() => setRevealed(null), 30_000)
    return () => window.clearTimeout(timeout)
  }, [revealed])

  useEffect(() => {
    setRevealed(null)
    setShowStepUp(false)
    setAdminPassword('')
    setRevealError('')
  }, [detail?.user.user_id])

  if (!detail) return <DetailPageState loading={loading} error={error} onBack={onBack} />
  const user = detail.user

  async function requestReveal(stepUpToken: string) {
    const response = await revealPassword(token, stepUpToken, user.user_id)
    setRevealed(response.password)
    setShowStepUp(false)
    setAdminPassword('')
  }

  function isExpiredStepUpError(reason: unknown) {
    return /401|403|expired|invalid|step.?up/i.test(reason instanceof Error ? reason.message : String(reason))
  }

  async function revealWithCachedStepUp() {
    const cachedToken = getStepUpToken(token)
    if (!cachedToken) {
      setShowStepUp(true)
      return
    }
    setBusy(true)
    setRevealError('')
    try {
      await requestReveal(cachedToken)
    } catch (reason) {
      if (isExpiredStepUpError(reason)) {
        clearStepUpSession()
        setShowStepUp(true)
        setRevealError('Die Sicherheitsbestätigung ist abgelaufen. Bitte erneut bestätigen.')
      } else {
        setRevealError(reason instanceof Error ? reason.message : 'Passwort konnte nicht angezeigt werden.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function reveal(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setRevealError('')
    try {
      const elevated = await stepUp(token, adminPassword)
      rememberStepUp(token, elevated.step_up_token, elevated.expires_in)
      await requestReveal(elevated.step_up_token)
    } catch (reason) {
      if (isExpiredStepUpError(reason)) clearStepUpSession()
      setRevealError(reason instanceof Error ? reason.message : 'Passwort konnte nicht angezeigt werden.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="space-y-6"><BackButton label="Zurück zu Konten" onClick={onBack} /><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-lg font-semibold text-primary-700">{(user.display_name || user.username).slice(0, 1).toUpperCase()}</span><div><p className="text-sm font-medium text-primary-600">Konto</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">{user.display_name || user.username}</h1><p className="mt-1 font-mono text-xs text-surface-400">{user.school_id}:{user.username}</p></div></div><Badge variant={statusVariant(user.activity_state)}><span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />{statusLabel(user.activity_state)}</Badge></div><div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"><Metric label="Anmeldungen" value={number(user.login_count)} help={`Erste: ${date(user.first_seen)}`} icon={CheckCircle2} tone="amber" /><Metric label="Sitzungen" value={number(user.session_count)} help="Erfasste Authentifizierungen" icon={Activity} tone="green" /><Metric label="Aktivzeit" value={duration(user.total_active_seconds)} help="Gemessene Nutzung" icon={CalendarDays} /><Metric label="Letzte Aktivität" value={date(user.last_seen)} help={date(user.last_seen, true)} icon={Users} /></div><div className="grid gap-4 lg:grid-cols-2"><Card><CardHeader><CardTitle className="text-base">Profil</CardTitle><CardDescription>Gespeicherte Schulportal-Informationen</CardDescription></CardHeader><CardContent className="space-y-4"><KeyValue label="Schul-ID" value={user.school_id} /><KeyValue label="Benutzername" value={user.username} /><KeyValue label="E-Mail" value={user.email || 'Nicht hinterlegt'} /><KeyValue label="Klasse" value={user.class_name || 'Nicht hinterlegt'} /><KeyValue label="Erste Anmeldung" value={date(user.first_seen, true)} /><KeyValue label="Letzte Anmeldung" value={date(user.last_login, true)} /><details className="rounded-xl border border-surface-200 dark:border-surface-700"><summary className="cursor-pointer px-3 py-2 text-xs text-surface-500">Gespeichertes Profil-JSON</summary><pre className="max-h-64 overflow-auto border-t border-surface-200 p-3 font-mono text-[10px] leading-relaxed dark:border-surface-700">{JSON.stringify(detail.profile, null, 2)}</pre></details></CardContent></Card><Card><CardHeader><CardTitle className="text-base">Gespeicherter Zustand</CardTitle><CardDescription>Persönliche Einstellungen und Abonnements</CardDescription></CardHeader><CardContent className="space-y-4"><div className="grid grid-cols-2 gap-4"><KeyValue label="Eigene Stunden" value={number(detail.state.custom_lessons.length)} /><KeyValue label="Klassenlinks" value={number(Object.keys(detail.state.class_links).length)} /><KeyValue label="Push-Abos" value={number(detail.state.push_subscription_count)} /><KeyValue label="Benachrichtigungen" value={detail.state.notification_preferences.enabled ? 'Aktiv' : 'Aus'} /></div><Separator /><div className="text-xs text-surface-500"><p>Präferenzen gespeichert</p><pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-surface-50 p-3 font-mono text-[10px] dark:bg-surface-800">{JSON.stringify(detail.state.preferences, null, 2)}</pre></div></CardContent></Card></div><Card><CardHeader><div className="flex items-center justify-between"><div><CardTitle className="text-base">Gespeichertes Passwort</CardTitle><CardDescription className="mt-1">Nur das aktuell gespeicherte Sitzungs-Passwort</CardDescription></div><Badge variant={detail.credentials.available ? 'success' : 'muted'}>{detail.credentials.available ? 'Verfügbar' : 'Nicht gespeichert'}</Badge></div></CardHeader><CardContent className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><KeyValue label="Status" value={detail.credentials.available ? 'Verschlüsselt gespeichert' : 'Nicht vorhanden'} /><KeyValue label="Gültig bis" value={date(detail.credentials.expires_at, true)} /></div>{revealed ? <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3"><code className="min-w-0 flex-1 overflow-auto font-mono text-xs text-amber-900">{revealed}</code><Button variant="outline" size="icon" onClick={() => navigator.clipboard?.writeText(revealed)} aria-label="Passwort kopieren"><Copy size={15} /></Button></div> : showStepUp ? <form className="space-y-3 rounded-xl border border-primary-100 bg-primary-50/50 p-3" onSubmit={reveal}><label className="block text-xs font-medium text-surface-700">Eigenes Schulportal-Passwort<Input className="mt-1.5 bg-white" type="password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} autoFocus required autoComplete="current-password" /></label><div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => { setShowStepUp(false); setAdminPassword(''); setRevealError('') }}>Abbrechen</Button><Button size="sm" disabled={busy}>{busy ? 'Wird geprüft …' : 'Passwort anzeigen'}</Button></div></form> : <Button variant="outline" size="sm" disabled={!detail.credentials.available} onClick={() => setShowStepUp(true)}><Eye size={15} className="mr-2" />Passwort anzeigen</Button>}{revealError && <div role="alert" className="flex gap-2 text-xs text-red-600"><AlertCircle size={14} className="shrink-0" />{revealError}</div>}<p className="flex items-center gap-1.5 text-[11px] text-surface-400"><ShieldCheck size={13} />Admin-Aktion wird protokolliert.</p></CardContent></Card></div>
}

function parseRoute(): RouteState {
  const parts = window.location.hash.slice(1).split('/')
  const page = parts[0] as Page
  if (page === 'user' || page === 'school') return { page, id: parts.slice(1).join('/') ? decodeURIComponent(parts.slice(1).join('/')) : undefined }
  if (page === 'overview' || page === 'analytics' || page === 'audit' || page === 'users' || page === 'schools' || page === 'uptime' || page === 'feedback') return { page }
  return { page: 'overview' }
}

function routeHash(route: RouteState) {
  return route.id ? `#${route.page}/${encodeURIComponent(route.id)}` : `#${route.page}`
}

function Dashboard({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [route, setRoute] = useState<RouteState>(parseRoute)
  const [days] = useState(30)
  const [overview, setOverview] = useState<Overview | null>(null)
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(true)
  const [analyticsError, setAnalyticsError] = useState('')
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([])
  const [auditTotal, setAuditTotal] = useState(0)
  const [auditQuery, setAuditQuery] = useState('')
  const [auditRequestQuery, setAuditRequestQuery] = useState('')
  const [auditAction, setAuditAction] = useState('')
  const [auditOffset, setAuditOffset] = useState(0)
  const [auditLoading, setAuditLoading] = useState(true)
  const [auditError, setAuditError] = useState('')
  const [uptime, setUptime] = useState<UptimeStatus | null>(null)
  const [schoolMap, setSchoolMap] = useState<SchoolMap | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [search, setSearch] = useState('')
  const [state, setState] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [userDetail, setUserDetail] = useState<UserDetail | null>(null)
  const [schoolDetail, setSchoolDetail] = useState<SchoolDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [uptimeChecking, setUptimeChecking] = useState(false)
  const [uptimeError, setUptimeError] = useState('')

  useEffect(() => {
    const handler = () => setRoute(parseRoute())
    window.addEventListener('hashchange', handler)
    window.addEventListener('popstate', handler)
    return () => { window.removeEventListener('hashchange', handler); window.removeEventListener('popstate', handler) }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      const [overviewResult, mapResult, usersResult, uptimeResult] = await Promise.allSettled([getOverview(token, days), getSchoolMap(token, days), getUsers(token, search, state), getUptime(token)])
      if (cancelled) return
      const authError = [overviewResult, mapResult, usersResult, uptimeResult].find((result) => result.status === 'rejected' && /401|403|admin session|unauthorized/i.test(String(result.reason)))
      if (authError) { onLogout(); return }
      if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value)
      if (mapResult.status === 'fulfilled') setSchoolMap(mapResult.value)
      if (usersResult.status === 'fulfilled') setUsers(usersResult.value.users)
      if (uptimeResult.status === 'fulfilled') setUptime(uptimeResult.value)
      if ([overviewResult, mapResult, usersResult, uptimeResult].every((result) => result.status === 'rejected')) setError('Die Admin-Daten konnten nicht geladen werden.')
      setLoading(false)
    }
    void load()
    return () => { cancelled = true }
  }, [token, days, search, state, onLogout])

  useEffect(() => {
    let cancelled = false
    async function loadAnalytics() {
      setAnalyticsLoading(true)
      setAnalyticsError('')
      try {
        setAnalytics(await getAnalytics(token))
      } catch (reason) {
        if (/401|403|admin session|unauthorized/i.test(String(reason))) onLogout()
        else setAnalyticsError(reason instanceof Error ? reason.message : 'Analytics konnten nicht geladen werden.')
      } finally {
        if (!cancelled) setAnalyticsLoading(false)
      }
    }
    void loadAnalytics()
    return () => { cancelled = true }
  }, [token, onLogout])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAuditRequestQuery(auditQuery.trim())
      setAuditOffset(0)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [auditQuery])

  useEffect(() => {
    if (route.page !== 'audit') return
    let cancelled = false
    async function loadAudit() {
      setAuditLoading(true)
      setAuditError('')
      try {
        const result = await getAudit(token, { offset: auditOffset, query: auditRequestQuery, action: auditAction })
        if (!cancelled) {
          setAuditEvents(result.events)
          setAuditTotal(result.total)
        }
      } catch (reason) {
        if (cancelled) return
        if (/401|403|admin session|unauthorized/i.test(String(reason))) onLogout()
        else setAuditError(reason instanceof Error ? reason.message : 'Audit-Daten konnten nicht geladen werden.')
      } finally {
        if (!cancelled) setAuditLoading(false)
      }
    }
    void loadAudit()
    return () => { cancelled = true }
  }, [route.page, token, onLogout, auditOffset, auditRequestQuery, auditAction])

  useEffect(() => {
    let cancelled = false
    const timer = window.setInterval(() => {
      void getUptime(token).then((result) => {
        if (!cancelled) {
          setUptime(result)
          setUptimeError('')
        }
      }).catch((reason) => {
        if (!cancelled) {
          if (/401|403|admin session|unauthorized/i.test(String(reason))) onLogout()
          else setUptimeError(reason instanceof Error ? reason.message : 'Uptime-Daten konnten nicht aktualisiert werden.')
        }
      })
    }, 60_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [token, onLogout])

  async function checkUptime() {
    setUptimeChecking(true)
    setUptimeError('')
    try {
      setUptime(await runUptimeCheck(token))
    } catch (reason) {
      if (/401|403|admin session|unauthorized/i.test(String(reason))) onLogout()
      else setUptimeError(reason instanceof Error ? reason.message : 'Uptime-Check konnte nicht ausgeführt werden.')
    } finally {
      setUptimeChecking(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function loadDetail() {
      if ((route.page !== 'user' && route.page !== 'school') || !route.id) return
      setDetailLoading(true)
      setDetailError('')
      setUserDetail(null)
      setSchoolDetail(null)
      try {
        if (route.page === 'user') setUserDetail(await getUserDetail(token, route.id))
        else setSchoolDetail(await getSchoolDetail(token, route.id))
      } catch (reason) {
        if (/401|403|admin session|unauthorized/i.test(String(reason))) onLogout()
        else setDetailError(reason instanceof Error ? reason.message : 'Details konnten nicht geladen werden.')
      } finally {
        if (!cancelled) setDetailLoading(false)
      }
    }
    void loadDetail()
    return () => { cancelled = true }
  }, [route.page, route.id, token, onLogout])

  function navigate(page: Page, id?: string) {
    const next = { page, id }
    setRoute(next)
    window.history.pushState({}, '', routeHash(next))
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  const nav: Array<{ page: Page; label: string; icon: typeof LayoutDashboard }> = [{ page: 'overview', label: 'Übersicht', icon: LayoutDashboard }, { page: 'analytics', label: 'Analytics', icon: BarChart3 }, { page: 'audit', label: 'Audit', icon: ScrollText }, { page: 'users', label: 'Konten', icon: Users }, { page: 'schools', label: 'Schulen', icon: SchoolIcon }, { page: 'uptime', label: 'Uptime', icon: HeartPulse }, { page: 'feedback', label: 'Feedback', icon: MessageSquareText }]
  const activeNavPage = route.page === 'user' ? 'users' : route.page === 'school' ? 'schools' : route.page
  const pageLabel = route.page === 'user' ? 'Konto' : route.page === 'school' ? 'Schule' : nav.find((item) => item.page === route.page)?.label || 'Übersicht'

  return <div className="min-h-screen bg-surface-50 dark:bg-surface-950"><aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-surface-200 bg-white p-4 dark:border-surface-800 dark:bg-surface-900 md:flex md:flex-col"><Logo /><Separator className="my-6" /><nav className="space-y-1">{nav.map(({ page: target, label, icon: NavIcon }) => <button key={target} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${activeNavPage === target ? 'bg-primary-50 font-medium text-primary-700 dark:bg-primary-950 dark:text-primary-300' : 'text-surface-600 hover:bg-surface-50 dark:text-surface-400 dark:hover:bg-surface-800'}`} onClick={() => navigate(target)}><NavIcon size={17} />{label}</button>)}</nav><div className="mt-auto space-y-3"><div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/30"><div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-500" />API verbunden</div><p className="mt-1 pl-4 text-[10px] text-emerald-700/70 dark:text-emerald-300/70">{overview?.runtime.provider || 'Wird geprüft'}</p></div><Button variant="ghost" className="w-full justify-start" onClick={onLogout}><LogOut size={16} className="mr-2" />Abmelden</Button></div></aside><div className="md:pl-60"><header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-surface-200 bg-white/95 px-4 backdrop-blur sm:px-6 dark:border-surface-800 dark:bg-surface-900/95"><div className="flex items-center gap-3 md:hidden"><Logo /></div><div className="hidden text-sm text-surface-500 md:block">Administration <ChevronRight size={14} className="mx-1 inline" /> <span className="text-surface-800 dark:text-surface-200">{pageLabel}</span></div><div className="flex items-center gap-2"><span className="hidden items-center gap-1.5 text-xs text-surface-500 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Aktuell</span><Button variant="outline" size="icon" onClick={() => window.location.reload()} aria-label="Neu laden"><RefreshCw size={15} /></Button><Button variant="outline" size="icon" className="md:hidden" onClick={onLogout} aria-label="Abmelden"><LogOut size={15} /></Button></div></header><main className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">{error && <div role="alert" className="mb-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><span className="flex items-center gap-2"><AlertCircle size={16} />{error}</span><Button variant="ghost" size="sm" onClick={() => window.location.reload()}>Erneut versuchen</Button></div>}{route.page === 'overview' && <OverviewPage overview={overview} schoolMap={schoolMap} onSchool={(schoolId) => schoolId === '__all__' ? navigate('schools') : navigate('school', schoolId)} />}{route.page === 'analytics' && <AnalyticsPage analytics={analytics} loading={analyticsLoading} error={analyticsError} />}{route.page === 'audit' && <AuditPage events={auditEvents} total={auditTotal} loading={auditLoading} error={auditError} query={auditQuery} action={auditAction} offset={auditOffset} onQueryChange={(value) => { setAuditQuery(value); setAuditOffset(0) }} onActionChange={(value) => { setAuditAction(value); setAuditOffset(0) }} onOffsetChange={setAuditOffset} />}{route.page === 'users' && <UsersPage users={users} loading={loading} search={search} setSearch={setSearch} state={state} setState={setState} onUser={(user) => navigate('user', user.user_id)} />}{route.page === 'schools' && <SchoolsPage schoolMap={schoolMap} onSchool={(schoolId) => schoolId === '__all__' ? navigate('schools') : navigate('school', schoolId)} />}{route.page === 'uptime' && <UptimePage uptime={uptime} loading={loading} checking={uptimeChecking} error={uptimeError} onCheck={() => void checkUptime()} />}{route.page === 'feedback' && <FeedbackPage token={token} onLogout={onLogout} />}{route.page === 'system' && <SystemPage overview={overview} />}{route.page === 'school' && <SchoolDetailPage detail={schoolDetail} loading={detailLoading} error={detailError} onBack={() => navigate('schools')} onUser={(user) => navigate('user', user.user_id)} />}{route.page === 'user' && <UserDetailPage detail={userDetail} loading={detailLoading} error={detailError} token={token} onBack={() => navigate('users')} />}</main></div></div>
}

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) || '')
  const acceptToken = useCallback((value: string) => { sessionStorage.setItem(TOKEN_KEY, value); setToken(value) }, [])
  const logout = useCallback(() => { sessionStorage.removeItem(TOKEN_KEY); clearStepUpSession(); setToken('') }, [])
  return token ? <Dashboard token={token} onLogout={logout} /> : <Login onLogin={acceptToken} />
}
