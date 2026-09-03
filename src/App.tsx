import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  AdminUser,
  getOverview,
  getSchools,
  getUserDetail,
  getUsers,
  login,
  Overview,
  revealPassword,
  stepUp,
  UserDetail,
  District,
  School,
} from './api'

const TOKEN_KEY = 'lanis_admin_access_token'

function formatNumber(value: number | undefined) {
  return new Intl.NumberFormat('de-DE').format(value || 0)
}

function formatDuration(seconds: number | undefined) {
  const total = Math.max(0, Math.round(seconds || 0))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (hours) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function normalize(text: string) {
  return text.toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function levenshtein(a: string, b: string) {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let row = 1; row <= a.length; row += 1) {
    let diagonal = previous[0]
    previous[0] = row
    for (let column = 1; column <= b.length; column += 1) {
      const above = previous[column]
      previous[column] = Math.min(
        previous[column] + 1,
        previous[column - 1] + 1,
        diagonal + (a[row - 1] === b[column - 1] ? 0 : 1),
      )
      diagonal = above
    }
  }
  return previous[b.length]
}

function fuzzyScore(query: string, target: string) {
  const q = normalize(query)
  const t = normalize(target)
  if (!q || !t) return 0
  if (t.includes(q)) return q.length / t.length + 1
  return q.split(/\s+/).reduce((total, token) => {
    const best = t.split(/\s+/).reduce((score, word) => {
      if (word === token) return Math.max(score, 1)
      if (word.includes(token)) return Math.max(score, 0.7)
      if (token.includes(word)) return Math.max(score, 0.5)
      const distance = levenshtein(token, word)
      return distance <= 2 && distance / Math.max(token.length, word.length) <= 0.5
        ? Math.max(score, 0.3 * (1 - distance / Math.max(token.length, word.length)))
        : score
    }, 0)
    return total + best
  }, 0) / q.split(/\s+/).length
}

function getCookie(name: string) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`))
  return match ? decodeURIComponent(match[2]) : ''
}

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)};max-age=${60 * 60 * 24 * 365};path=/;SameSite=Lax`
}

function LoginScreen({ onLogin }: { onLogin: (token: string) => void }) {
  const [schoolId, setSchoolId] = useState('')
  const [schoolSearch, setSchoolSearch] = useState('')
  const [allDistricts, setAllDistricts] = useState<District[]>([])
  const [schoolResults, setSchoolResults] = useState<Array<School & { districtName?: string }>>([])
  const [showSchoolDropdown, setShowSchoolDropdown] = useState(false)
  const [schoolListError, setSchoolListError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const schoolInputRef = useRef<HTMLInputElement>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const savedSchoolId = getCookie('lastAdminSchoolId')
    const savedSchoolName = getCookie('lastAdminSchoolName')
    const savedSchoolLocation = getCookie('lastAdminSchoolLocation')
    if (savedSchoolId && savedSchoolName) {
      setSchoolId(savedSchoolId)
      setSchoolSearch(`${savedSchoolName} (${savedSchoolLocation})`.replace(' ()', ''))
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void getSchools(controller.signal)
      .then((result) => setAllDistricts(Array.isArray(result.districts) ? result.districts : []))
      .catch((reason) => {
        if (reason?.name !== 'AbortError') setSchoolListError('Schulliste konnte nicht geladen werden.')
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const query = schoolSearch.trim()
    if (query.length < 2) {
      setSchoolResults([])
      return
    }
    const timer = window.setTimeout(() => {
      const scored = allDistricts.flatMap((district) => district.schools.map((school) => ({
        school: { ...school, districtName: district.name },
        score: Math.max(fuzzyScore(query, school.name), fuzzyScore(query, school.location)),
      })))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
      setSchoolResults(scored.slice(0, 50).map((entry) => entry.school))
    }, 150)
    return () => window.clearTimeout(timer)
  }, [allDistricts, schoolSearch])

  useEffect(() => {
    const closeDropdown = (event: MouseEvent) => {
      if (schoolInputRef.current && !schoolInputRef.current.contains(event.target as Node)) setShowSchoolDropdown(false)
    }
    document.addEventListener('mousedown', closeDropdown)
    return () => document.removeEventListener('mousedown', closeDropdown)
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (!schoolId) {
        setError('Bitte wähle deine Schule aus der Liste aus.')
        return
      }
      const result = await login(schoolId, username, password)
      onLogin(result.access_token)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Admin login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-shell">
      <div className="login-glow" />
      <section className="login-card">
        <div className="brand-mark"><span>✦</span> LANIS</div>
        <p className="eyebrow">Schulportal Hessen · Adminzugang</p>
        <h1>Anmelden</h1>
        <p className="login-copy">Wähle deine Schule und melde dich mit deinem allowlisteten Schulportal-Konto an.</p>
        <form onSubmit={submit} className="login-form">
          <label className="school-field">Schule suchen<input ref={schoolInputRef} value={schoolSearch} onChange={(event) => { setSchoolSearch(event.target.value); setSchoolId(''); setShowSchoolDropdown(event.target.value.trim().length >= 2) }} onFocus={() => { if (schoolSearch.trim().length >= 2) setShowSchoolDropdown(true) }} placeholder="Schulname oder Ort eingeben..." required autoComplete="off" />
            {showSchoolDropdown && <div className="school-dropdown">{schoolResults.length ? schoolResults.map((school) => <button type="button" key={`${school.id}-${school.name}`} onMouseDown={(event) => { event.preventDefault(); setSchoolId(school.id); setSchoolSearch(`${school.name} (${school.location})${school.districtName ? ` – ${school.districtName}` : ''}`); setCookie('lastAdminSchoolId', school.id); setCookie('lastAdminSchoolName', school.name); setCookie('lastAdminSchoolLocation', school.location); setShowSchoolDropdown(false) }}><strong>{school.name}</strong><span> ({school.location})</span>{school.districtName && <small>{school.districtName}</small>}</button>) : <div className="school-empty">Keine Schulen gefunden</div>}</div>}
          </label>
          <label>Benutzername<input value={username} onChange={(event) => setUsername(event.target.value)} required autoComplete="username" placeholder="vorname.nachname" /></label>
          <label>Passwort<div className="password-field"><input type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" placeholder="Passwort eingeben" /><button type="button" className="password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Passwort ausblenden' : 'Passwort anzeigen'}>{showPassword ? '◉' : '◌'}</button></div></label>
          {schoolListError && <div className="alert error">{schoolListError}</div>}
          {error && <div className="alert error">{error}</div>}
          <button className="primary-button" disabled={busy || !schoolId}>{busy ? 'Anmelden…' : 'Anmelden'} <span>↗</span></button>
        </form>
        <p className="security-note"><span>⌁</span> Deine Zugangsdaten werden nur an die geschützte LANIS API gesendet.</p>
      </section>
    </main>
  )
}

function Sparkline({ series }: { series: Overview['login_series'] }) {
  if (!series.length) return <div className="chart-empty">Login history will appear here as users return.</div>
  const width = 720
  const height = 210
  const max = Math.max(...series.map((point) => point.logins), 1)
  const points = series.map((point, index) => {
    const x = (index / Math.max(series.length - 1, 1)) * width
    const y = height - (point.logins / max) * (height - 24) - 12
    return `${x},${y}`
  }).join(' ')
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily login trend">
      <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#22d3ee" stopOpacity=".32" /><stop offset="1" stopColor="#22d3ee" stopOpacity="0" /></linearGradient></defs>
      <polygon points={`0,${height} ${points} ${width},${height}`} fill="url(#area)" />
      <polyline points={points} fill="none" stroke="#22d3ee" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {series.map((point, index) => <circle key={point.date} cx={(index / Math.max(series.length - 1, 1)) * width} cy={height - (point.logins / max) * (height - 24) - 12} r="4" fill="#07111d" stroke="#67e8f9" strokeWidth="2" />)}
    </svg>
  )
}

function MetricCard({ label, value, detail, tone = '' }: { label: string; value: string; detail: string; tone?: string }) {
  return <article className={`metric-card ${tone}`}><div className="metric-label">{label}</div><strong>{value}</strong><span>{detail}</span></article>
}

function UserDrawer({ detail, token, onClose }: { detail: UserDetail; token: string; onClose: () => void }) {
  const [password, setPassword] = useState<string | null>(null)
  const [revealError, setRevealError] = useState('')
  const [revealing, setRevealing] = useState(false)

  async function reveal() {
    const adminPassword = window.prompt('Re-enter your Schulportal password to reveal this credential:')
    if (!adminPassword) return
    setRevealError('')
    setRevealing(true)
    try {
      const elevated = await stepUp(token, adminPassword)
      const result = await revealPassword(elevated.step_up_token, detail.user.user_id)
      setPassword(result.password)
      window.setTimeout(() => setPassword(null), 30_000)
    } catch (reason) {
      setRevealError(reason instanceof Error ? reason.message : 'Could not reveal password')
    } finally {
      setRevealing(false)
    }
  }

  return <aside className="drawer" aria-label="User details">
    <div className="drawer-head"><div><p className="eyebrow">Account inspector</p><h2>{detail.user.display_name || detail.user.username}</h2><span className="mono">{detail.user.user_id}</span></div><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>
    <div className="drawer-scroll">
      <div className="detail-status"><span className={`state-dot ${detail.user.activity_state}`} />{detail.user.activity_state}<span className="muted">Last seen {formatDate(detail.user.last_seen)}</span></div>
      <section className="detail-section"><h3>Activity</h3><div className="detail-grid"><div><span>First seen</span><b>{formatDate(detail.user.first_seen)}</b></div><div><span>Last login</span><b>{formatDate(detail.user.last_login)}</b></div><div><span>Logins</span><b>{formatNumber(detail.user.login_count)}</b></div><div><span>Sessions</span><b>{formatNumber(detail.user.session_count)}</b></div><div><span>Tracked active time</span><b>{formatDuration(detail.user.total_active_seconds)}</b></div><div><span>Push subscriptions</span><b>{detail.state.push_subscription_count}</b></div></div></section>
      <section className="detail-section"><h3>Profile</h3><div className="profile-list"><div><span>School</span><b>{detail.user.school_id}</b></div><div><span>Email</span><b>{detail.user.email || '—'}</b></div><div><span>Class</span><b>{detail.user.class_name || '—'}</b></div></div><pre className="json-block">{JSON.stringify(detail.profile, null, 2)}</pre></section>
      <section className="detail-section"><h3>Stored credential</h3><div className="credential-row"><div><span>Status</span><b>{detail.credentials.available ? 'Available' : 'Not retained'}</b></div><div><span>Expires</span><b>{formatDate(detail.credentials.expires_at)}</b></div></div>{password ? <div className="revealed-password"><code>{password}</code><button className="secondary-button" onClick={() => navigator.clipboard?.writeText(password)}>Copy</button></div> : <button className="secondary-button" disabled={!detail.credentials.available || revealing} onClick={reveal}>{revealing ? 'Re-authenticating…' : 'Reveal password'}</button>}{revealError && <div className="alert error">{revealError}</div>}<p className="field-help">Reveal is audited and automatically hides after 30 seconds.</p></section>
      <section className="detail-section"><h3>Saved state</h3><div className="detail-grid"><div><span>Custom lessons</span><b>{detail.state.custom_lessons.length}</b></div><div><span>Class links</span><b>{Object.keys(detail.state.class_links).length}</b></div><div><span>Notifications</span><b>{detail.state.notification_preferences.enabled ? 'Enabled' : 'Off'}</b></div></div></section>
    </div>
  </aside>
}

function Dashboard({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [days, setDays] = useState(30)
  const [search, setSearch] = useState('')
  const [state, setState] = useState('')
  const [selected, setSelected] = useState<UserDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const [nextOverview, nextUsers] = await Promise.all([getOverview(token, days), getUsers(token, search, state)])
      setOverview(nextOverview)
      setUsers(nextUsers.users)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not load dashboard'
      setError(message)
      if (/session|admin/i.test(message)) onLogout()
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void refresh() }, [days, search, state])

  async function openUser(user: AdminUser) {
    try { setSelected(await getUserDetail(token, user.user_id)) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load user') }
  }

  const summary = overview?.summary
  const returningRate = summary && summary.login_count
    ? Math.max(0, Math.min(100, Math.round(((summary.login_count - summary.total_users) / summary.login_count) * 100)))
    : 0
  const lastPoint = overview?.login_series.at(-1)

  return <div className="app-shell">
    <header className="topbar"><div className="brand-mark"><span>✦</span> LANIS <em>control room</em></div><div className="topbar-actions"><span className="live-pill"><i /> Live telemetry</span><button className="ghost-button" onClick={refresh}>↻ Refresh</button><button className="ghost-button" onClick={onLogout}>Sign out</button></div></header>
    <main className="dashboard">
      <section className="page-intro"><div><p className="eyebrow">Operational overview</p><h1>Good morning, operator.</h1><p>Understand who is returning, what is healthy, and where attention belongs.</p></div><div className="range-control"><span>Window</span>{[7, 30, 90].map((option) => <button key={option} className={days === option ? 'selected' : ''} onClick={() => setDays(option)}>{option}d</button>)}</div></section>
      {error && <div className="alert error">{error}</div>}
      <section className="metrics-grid"><MetricCard label="Users on record" value={formatNumber(summary?.total_users)} detail={`${formatNumber(summary?.new_users_today)} new in the last day`} /><MetricCard label="Active this week" value={formatNumber(summary?.active_users_7d)} detail={`${formatNumber(summary?.active_users_24h)} seen in 24 hours`} tone="cyan" /><MetricCard label="Tracked active time" value={formatDuration(summary?.total_active_seconds)} detail={`${formatDuration(summary?.average_active_seconds_per_user)} average per account`} /><MetricCard label="Returning sessions" value={`${returningRate}%`} detail={`${formatNumber(summary?.login_count)} total successful logins`} tone="violet" /></section>
      <section className="main-grid"><article className="panel trend-panel"><div className="panel-head"><div><p className="eyebrow">Return rhythm</p><h2>When people open LANIS</h2></div><div className="trend-total"><strong>{formatNumber(lastPoint?.logins)}</strong><span>latest-day opens</span></div></div><Sparkline series={overview?.login_series || []} /><div className="chart-footer"><span>Daily successful logins</span><span>Approximate activity time excludes idle gaps over five minutes</span></div></article><article className="panel health-panel"><div className="panel-head"><div><p className="eyebrow">Runtime</p><h2>Service pulse</h2></div><span className="status-badge healthy"><i /> Operational</span></div><div className="pulse-ring"><div><strong>OK</strong><span>{overview?.runtime.provider || 'Waiting'}</span></div></div><div className="health-list"><div><span>Metrics generated</span><b>{formatDate(overview?.generated_at)}</b></div><div><span>Session cache</span><b>{overview?.runtime.session_cache || '—'}</b></div>{overview?.runtime.queue && <div><span>Queue</span><b>{overview.runtime.queue.pending_tasks} pending · {overview.runtime.queue.active_tasks} active</b></div>}</div></article></section>
      <section className="panel users-panel"><div className="panel-head"><div><p className="eyebrow">Account intelligence</p><h2>Every account, one click away</h2></div><span className="result-count">{formatNumber(users.length)} shown</span></div><div className="filters"><label className="search-box"><span>⌕</span><input placeholder="Search name, username, email…" value={search} onChange={(event) => setSearch(event.target.value)} /></label><select value={state} onChange={(event) => setState(event.target.value)}><option value="">All activity states</option><option value="active">Active now</option><option value="inactive">Inactive</option><option value="dormant">Dormant</option></select></div>{loading ? <div className="table-empty">Loading live account data…</div> : users.length ? <div className="table-wrap"><table><thead><tr><th>Account</th><th>School</th><th>Activity</th><th>Last seen</th><th>Opens</th><th>Time tracked</th></tr></thead><tbody>{users.map((user) => <tr key={user.user_id} onClick={() => openUser(user)}><td><div className="account-cell"><span className="avatar">{(user.display_name || user.username).slice(0, 1).toUpperCase()}</span><div><strong>{user.display_name || user.username}</strong><span>{user.email || user.username}</span></div></div></td><td className="mono">{user.school_id}</td><td><span className={`state-label ${user.activity_state}`}><i />{user.activity_state}</span></td><td>{formatDate(user.last_seen)}</td><td>{formatNumber(user.login_count)}</td><td>{formatDuration(user.total_active_seconds)}</td></tr>)}</tbody></table></div> : <div className="table-empty">No accounts match this view.</div>}</section>
    </main>
    {selected && <><button className="scrim" onClick={() => setSelected(null)} aria-label="Close details" /><UserDrawer detail={selected} token={token} onClose={() => setSelected(null)} /></>}
  </div>
}

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) || '')
  const authenticated = useMemo(() => Boolean(token), [token])
  function acceptToken(value: string) { sessionStorage.setItem(TOKEN_KEY, value); setToken(value) }
  function logout() { sessionStorage.removeItem(TOKEN_KEY); setToken('') }
  return authenticated ? <Dashboard token={token} onLogout={logout} /> : <LoginScreen onLogin={acceptToken} />
}
