import {
  FormEvent,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AdminUser,
  District,
  getOverview,
  getSchools,
  getUserDetail,
  getUsers,
  login,
  Overview,
  revealPassword,
  School,
  stepUp,
  UserDetail,
} from "./api";

const TOKEN_KEY = "lanis_admin_access_token";
type IconName =
  | "overview"
  | "users"
  | "schools"
  | "endpoints"
  | "audit"
  | "search"
  | "refresh"
  | "logout"
  | "chevron"
  | "close"
  | "eye"
  | "copy"
  | "shield"
  | "arrow";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    overview: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    schools: (
      <>
        <path d="m3 10 9-6 9 6" />
        <path d="M5 9v10h14V9M9 19v-6h6v6" />
      </>
    ),
    endpoints: (
      <>
        <path d="M4 6h16M4 12h10M4 18h13" />
        <circle cx="18" cy="12" r="2" />
        <circle cx="20" cy="18" r="2" />
      </>
    ),
    audit: (
      <>
        <path d="M9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 7h-5V2" />
        <path d="M20 7a9 9 0 1 0 1 8" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    copy: (
      <>
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
      </>
    ),
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />,
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`logo ${compact ? "compact" : ""}`}>
      <span className="logo-mark">
        <i />
        <i />
        <i />
        <i />
      </span>
      {!compact && (
        <span>
          <strong>LANIS</strong>
          <small>Administration</small>
        </span>
      )}
    </div>
  );
}

const formatNumber = (value?: number) =>
  new Intl.NumberFormat("de-DE").format(value || 0);
function formatDuration(seconds?: number) {
  const total = Math.max(0, Math.round(seconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours
    ? `${hours} Std.${minutes ? ` ${minutes} Min.` : ""}`
    : `${minutes} Min.`;
}
function formatDate(value?: string | null, short = false) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(
    "de-DE",
    short
      ? { day: "2-digit", month: "short" }
      : { dateStyle: "medium", timeStyle: "short" },
  ).format(new Date(value));
}
const normalize = (text: string) =>
  text.toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
function levenshtein(a: string, b: string) {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row += 1) {
    let diagonal = previous[0];
    previous[0] = row;
    for (let column = 1; column <= b.length; column += 1) {
      const above = previous[column];
      previous[column] = Math.min(
        previous[column] + 1,
        previous[column - 1] + 1,
        diagonal + (a[row - 1] === b[column - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return previous[b.length];
}
function fuzzyScore(query: string, target: string) {
  const q = normalize(query);
  const t = normalize(target);
  if (!q || !t) return 0;
  if (t.includes(q)) return q.length / t.length + 1;
  return (
    q.split(/\s+/).reduce(
      (total, token) =>
        total +
        t.split(/\s+/).reduce((score, word) => {
          if (word === token) return Math.max(score, 1);
          if (word.includes(token)) return Math.max(score, 0.7);
          if (token.includes(word)) return Math.max(score, 0.5);
          const distance = levenshtein(token, word);
          return distance <= 2 &&
            distance / Math.max(token.length, word.length) <= 0.5
            ? Math.max(
                score,
                0.3 * (1 - distance / Math.max(token.length, word.length)),
              )
            : score;
        }, 0),
      0,
    ) / q.split(/\s+/).length
  );
}
function getCookie(name: string) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : "";
}
function setCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)};max-age=${60 * 60 * 24 * 365};path=/;SameSite=Lax`;
}

function LoginScreen({ onLogin }: { onLogin: (token: string) => void }) {
  const [schoolId, setSchoolId] = useState("");
  const [schoolSearch, setSchoolSearch] = useState("");
  const [allDistricts, setAllDistricts] = useState<District[]>([]);
  const [schoolResults, setSchoolResults] = useState<
    Array<School & { districtName?: string }>
  >([]);
  const [showSchoolDropdown, setShowSchoolDropdown] = useState(false);
  const [schoolListError, setSchoolListError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const schoolFieldRef = useRef<HTMLLabelElement>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const id = getCookie("lastAdminSchoolId");
    const name = getCookie("lastAdminSchoolName");
    const location = getCookie("lastAdminSchoolLocation");
    if (id && name) {
      setSchoolId(id);
      setSchoolSearch(`${name} (${location})`.replace(" ()", ""));
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void getSchools(controller.signal)
      .then((result) =>
        setAllDistricts(
          Array.isArray(result.districts) ? result.districts : [],
        ),
      )
      .catch((reason) => {
        if (reason?.name !== "AbortError")
          setSchoolListError("Die Schulliste konnte nicht geladen werden.");
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const query = schoolSearch.trim();
    if (query.length < 2) {
      setSchoolResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      const scored = allDistricts
        .flatMap((district) =>
          district.schools.map((school) => ({
            school: { ...school, districtName: district.name },
            score: Math.max(
              fuzzyScore(query, school.name),
              fuzzyScore(query, school.location),
            ),
          })),
        )
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score);
      setSchoolResults(scored.slice(0, 50).map((entry) => entry.school));
    }, 150);
    return () => window.clearTimeout(timer);
  }, [allDistricts, schoolSearch]);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (
        schoolFieldRef.current &&
        !schoolFieldRef.current.contains(event.target as Node)
      )
        setShowSchoolDropdown(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!schoolId) {
      setError("Wähle deine Schule aus der Ergebnisliste aus.");
      return;
    }
    setBusy(true);
    try {
      const result = await login(schoolId, username, password);
      onLogin(result.access_token);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Die Anmeldung ist fehlgeschlagen.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <section className="login-story">
        <Logo />
        <div className="story-copy">
          <span className="section-kicker">Interner Bereich</span>
          <h1>
            LANIS im Blick.
            <br />
            Ohne Umwege.
          </h1>
          <p>
            Nutzung verstehen, Systemzustand prüfen und einzelne Konten sicher
            untersuchen.
          </p>
        </div>
        <div className="story-signal" aria-hidden="true">
          <span>07</span>
          <div>
            {[28, 44, 72, 88, 64, 40, 20].map((height) => (
              <i key={height} style={{ height: `${height}%` }} />
            ))}
          </div>
          <span>17</span>
        </div>
        <p className="story-foot">Betriebsdaten für das Schulportal Hessen</p>
      </section>
      <section className="login-pane">
        <div className="login-card">
          <div className="login-heading">
            <span className="mobile-logo">
              <Logo />
            </span>
            <p className="section-kicker">Adminzugang</p>
            <h2>Anmelden</h2>
            <p>Nutze dein freigegebenes Schulportal-Konto.</p>
          </div>
          <form onSubmit={submit} className="login-form">
            <label ref={schoolFieldRef} className="school-field">
              <span>Schule</span>
              <div className="input-shell">
                <Icon name="schools" size={17} />
                <input
                  value={schoolSearch}
                  onChange={(event) => {
                    setSchoolSearch(event.target.value);
                    setSchoolId("");
                    setShowSchoolDropdown(
                      event.target.value.trim().length >= 2,
                    );
                  }}
                  onFocus={() => {
                    if (schoolSearch.trim().length >= 2)
                      setShowSchoolDropdown(true);
                  }}
                  placeholder="Schulname oder Ort"
                  required
                  autoComplete="off"
                />
              </div>
              {showSchoolDropdown && (
                <div className="school-dropdown">
                  {schoolResults.length ? (
                    schoolResults.map((school) => (
                      <button
                        type="button"
                        key={`${school.id}-${school.name}`}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          setSchoolId(school.id);
                          setSchoolSearch(
                            `${school.name} (${school.location})`,
                          );
                          setCookie("lastAdminSchoolId", school.id);
                          setCookie("lastAdminSchoolName", school.name);
                          setCookie("lastAdminSchoolLocation", school.location);
                          setShowSchoolDropdown(false);
                        }}
                      >
                        <strong>{school.name}</strong>
                        <span>{school.location}</span>
                        {school.districtName && (
                          <small>{school.districtName}</small>
                        )}
                      </button>
                    ))
                  ) : (
                    <div className="school-empty">
                      Keine passende Schule gefunden.
                    </div>
                  )}
                </div>
              )}
            </label>
            <label>
              <span>Benutzername</span>
              <div className="input-shell">
                <Icon name="users" size={17} />
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                  autoComplete="username"
                  placeholder="vorname.nachname"
                />
              </div>
            </label>
            <label>
              <span>Passwort</span>
              <div className="input-shell">
                <Icon name="shield" size={17} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Schulportal-Passwort"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={
                    showPassword ? "Passwort ausblenden" : "Passwort anzeigen"
                  }
                >
                  <Icon name="eye" size={17} />
                </button>
              </div>
            </label>
            {(schoolListError || error) && (
              <div className="alert error" role="alert">
                {error || schoolListError}
              </div>
            )}
            <button className="primary-button" disabled={busy || !schoolId}>
              {busy ? "Zugang wird geprüft …" : "Zum Dashboard"}
              <Icon name="arrow" />
            </button>
          </form>
          <p className="security-note">
            <Icon name="shield" size={15} />
            Die Anmeldung wird direkt über das Schulportal geprüft. Dein
            Passwort wird hier nicht gespeichert.
          </p>
        </div>
      </section>
    </main>
  );
}

function ActivityChart({ series }: { series: Overview["login_series"] }) {
  if (!series.length)
    return (
      <div className="chart-empty">
        <strong>Noch keine Aktivitätsdaten</strong>
        <span>
          Die Kurve entsteht mit den nächsten erfolgreichen Anmeldungen.
        </span>
      </div>
    );
  const max = Math.max(...series.map((point) => point.logins), 1);
  const visible = series.slice(-14);
  return (
    <div
      className="activity-chart"
      role="img"
      aria-label="Erfolgreiche Anmeldungen pro Tag"
    >
      <div className="chart-scale">
        <span>{formatNumber(max)}</span>
        <span>{formatNumber(Math.round(max / 2))}</span>
        <span>0</span>
      </div>
      <div className="chart-plot">
        <i className="grid-line top" />
        <i className="grid-line middle" />
        <i className="grid-line bottom" />
        {visible.map((point, index) => (
          <div className="chart-day" key={point.date}>
            <div className="bar-track">
              <span
                className={index === visible.length - 1 ? "latest" : ""}
                style={{
                  height: `${Math.max(5, (point.logins / max) * 100)}%`,
                }}
              >
                <b>{point.logins}</b>
              </span>
            </div>
            <small>
              {index % 2 === 0 || visible.length < 8
                ? formatDate(point.date, true)
                : ""}
            </small>
          </div>
        ))}
      </div>
    </div>
  );
}
function MetricCard({
  label,
  value,
  detail,
  accent = "",
}: {
  label: string;
  value: string;
  detail: string;
  accent?: string;
}) {
  return (
    <article className={`metric-card ${accent}`}>
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      <p>{detail}</p>
      <i className="metric-rule" />
    </article>
  );
}

function UserDrawer({
  detail,
  token,
  onClose,
}: {
  detail: UserDetail;
  token: string;
  onClose: () => void;
}) {
  const [password, setPassword] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [showStepUp, setShowStepUp] = useState(false);
  const [revealError, setRevealError] = useState("");
  const [revealing, setRevealing] = useState(false);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  async function reveal(event: FormEvent) {
    event.preventDefault();
    if (!adminPassword) return;
    setRevealError("");
    setRevealing(true);
    try {
      const elevated = await stepUp(token, adminPassword);
      const result = await revealPassword(
        elevated.step_up_token,
        detail.user.user_id,
      );
      setPassword(result.password);
      setAdminPassword("");
      setShowStepUp(false);
      window.setTimeout(() => setPassword(null), 30_000);
    } catch (reason) {
      setRevealError(
        reason instanceof Error
          ? reason.message
          : "Das Passwort konnte nicht angezeigt werden.",
      );
    } finally {
      setRevealing(false);
    }
  }
  const user = detail.user;
  return (
    <aside
      className="drawer"
      aria-label="Kontodetails"
      role="dialog"
      aria-modal="true"
    >
      <div className="drawer-head">
        <div className="drawer-identity">
          <span className="large-avatar">
            {(user.display_name || user.username).slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="section-kicker">Kontodetails</p>
            <h2>{user.display_name || user.username}</h2>
            <span className="utility">
              {user.school_id}:{user.username}
            </span>
          </div>
        </div>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Schließen"
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="drawer-scroll">
        <div className="detail-status">
          <span className={`state-label ${user.activity_state}`}>
            <i />
            {user.activity_state === "active"
              ? "Aktiv"
              : user.activity_state === "inactive"
                ? "Inaktiv"
                : "Ruhend"}
          </span>
          <span>Zuletzt {formatDate(user.last_seen)}</span>
        </div>
        <section className="detail-section">
          <div className="section-title">
            <h3>Aktivität</h3>
            <span>Kontoverlauf</span>
          </div>
          <div className="detail-grid">
            <div>
              <span>Erstmals angemeldet</span>
              <b>{formatDate(user.first_seen)}</b>
            </div>
            <div>
              <span>Letzte Anmeldung</span>
              <b>{formatDate(user.last_login)}</b>
            </div>
            <div>
              <span>Anmeldungen</span>
              <b>{formatNumber(user.login_count)}</b>
            </div>
            <div>
              <span>Sitzungen</span>
              <b>{formatNumber(user.session_count)}</b>
            </div>
            <div>
              <span>Erfasste Aktivität</span>
              <b>{formatDuration(user.total_active_seconds)}</b>
            </div>
            <div>
              <span>Push-Abos</span>
              <b>{detail.state.push_subscription_count}</b>
            </div>
          </div>
        </section>
        <section className="detail-section">
          <div className="section-title">
            <h3>Profil</h3>
            <span>Schulportal-Daten</span>
          </div>
          <div className="profile-list">
            <div>
              <span>Schul-ID</span>
              <b>{user.school_id}</b>
            </div>
            <div>
              <span>E-Mail</span>
              <b>{user.email || "Nicht hinterlegt"}</b>
            </div>
            <div>
              <span>Klasse</span>
              <b>{user.class_name || "Nicht hinterlegt"}</b>
            </div>
          </div>
          <details className="json-details">
            <summary>Gespeichertes Profil-JSON</summary>
            <pre>{JSON.stringify(detail.profile, null, 2)}</pre>
          </details>
        </section>
        <section className="detail-section credential-section">
          <div className="section-title">
            <h3>Zugangsdaten</h3>
            <span className={detail.credentials.available ? "available" : ""}>
              {detail.credentials.available ? "Verfügbar" : "Nicht gespeichert"}
            </span>
          </div>
          <div className="credential-meta">
            <div>
              <span>Status</span>
              <b>
                {detail.credentials.available
                  ? "Verschlüsselt gespeichert"
                  : "Nicht vorhanden"}
              </b>
            </div>
            <div>
              <span>Gültig bis</span>
              <b>{formatDate(detail.credentials.expires_at)}</b>
            </div>
          </div>
          {password ? (
            <div className="revealed-password">
              <div>
                <span>Temporär sichtbar</span>
                <code>{password}</code>
              </div>
              <button
                className="icon-button bordered"
                onClick={() => navigator.clipboard?.writeText(password)}
                aria-label="Passwort kopieren"
              >
                <Icon name="copy" />
              </button>
            </div>
          ) : showStepUp ? (
            <form className="step-up" onSubmit={reveal}>
              <label>
                <span>Eigenes Schulportal-Passwort bestätigen</span>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(event) => setAdminPassword(event.target.value)}
                  autoFocus
                  autoComplete="current-password"
                />
              </label>
              <div>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setShowStepUp(false);
                    setAdminPassword("");
                    setRevealError("");
                  }}
                >
                  Abbrechen
                </button>
                <button className="secondary-button" disabled={revealing}>
                  {revealing ? "Wird geprüft …" : "Bestätigen und anzeigen"}
                </button>
              </div>
            </form>
          ) : (
            <button
              className="secondary-button"
              disabled={!detail.credentials.available}
              onClick={() => setShowStepUp(true)}
            >
              <Icon name="eye" size={16} />
              Passwort anzeigen
            </button>
          )}
          {revealError && (
            <div className="alert error" role="alert">
              {revealError}
            </div>
          )}
          <p className="field-help">
            <Icon name="shield" size={14} />
            Die Anzeige wird protokolliert und nach 30 Sekunden automatisch
            verborgen.
          </p>
        </section>
        <section className="detail-section">
          <div className="section-title">
            <h3>Gespeicherter Zustand</h3>
            <span>Einstellungen</span>
          </div>
          <div className="detail-grid">
            <div>
              <span>Eigene Stunden</span>
              <b>{detail.state.custom_lessons.length}</b>
            </div>
            <div>
              <span>Klassenlinks</span>
              <b>{Object.keys(detail.state.class_links).length}</b>
            </div>
            <div>
              <span>Benachrichtigungen</span>
              <b>
                {detail.state.notification_preferences.enabled
                  ? "Aktiv"
                  : "Aus"}
              </b>
            </div>
          </div>
        </section>
      </div>
    </aside>
  );
}

function Dashboard({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [days, setDays] = useState(30);
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const [selected, setSelected] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [nextOverview, nextUsers] = await Promise.all([
        getOverview(token, days),
        getUsers(token, search, state),
      ]);
      setOverview(nextOverview);
      setUsers(nextUsers.users);
    } catch (reason) {
      const message =
        reason instanceof Error
          ? reason.message
          : "Das Dashboard konnte nicht geladen werden.";
      setError(message);
      if (/session|admin|token|unauthorized/i.test(message)) onLogout();
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, [days, search, state]);
  async function openUser(user: AdminUser) {
    try {
      setSelected(await getUserDetail(token, user.user_id));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Das Konto konnte nicht geladen werden.",
      );
    }
  }
  const summary = overview?.summary;
  const returningRate =
    summary && summary.login_count
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((summary.login_count - summary.total_users) /
                summary.login_count) *
                100,
            ),
          ),
        )
      : 0;
  const activeShare = summary?.total_users
    ? Math.round((summary.active_users_7d / summary.total_users) * 100)
    : 0;
  const navItems: Array<{
    name: IconName;
    label: string;
    href: string;
    enabled: boolean;
  }> = [
    { name: "overview", label: "Übersicht", href: "#overview", enabled: true },
    { name: "users", label: "Konten", href: "#users", enabled: true },
    { name: "schools", label: "Schulen", href: "#overview", enabled: false },
    {
      name: "endpoints",
      label: "Endpunkte",
      href: "#overview",
      enabled: false,
    },
    { name: "audit", label: "Audit", href: "#overview", enabled: false },
  ];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Logo />
        <nav aria-label="Hauptnavigation">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={(event) => {
                if (!item.enabled) event.preventDefault();
              }}
              className={`${item.label === "Übersicht" ? "active" : ""} ${!item.enabled ? "disabled" : ""}`}
              aria-disabled={!item.enabled}
              title={
                !item.enabled
                  ? "Wird mit dem zugehörigen Backend-Endpunkt verfügbar"
                  : undefined
              }
            >
              <Icon name={item.name} />
              <span>{item.label}</span>
              {!item.enabled && <small>Bald</small>}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="system-mini">
            <i />
            <span>
              <b>API verbunden</b>
              <small>{overview?.runtime.provider || "Wird geprüft"}</small>
            </span>
          </div>
          <button onClick={onLogout}>
            <Icon name="logout" />
            <span>Abmelden</span>
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="mobile-brand">
            <Logo compact />
          </div>
          <div className="breadcrumb">
            <span>Administration</span>
            <Icon name="chevron" size={14} />
            <b>Übersicht</b>
          </div>
          <div className="topbar-actions">
            <span className="freshness">
              <i />
              Aktuell ·{" "}
              {overview ? formatDate(overview.generated_at) : "wird geladen"}
            </span>
            <button
              className="icon-button bordered"
              onClick={refresh}
              aria-label="Daten aktualisieren"
            >
              <Icon name="refresh" />
            </button>
            <button
              className="mobile-logout icon-button bordered"
              onClick={onLogout}
              aria-label="Abmelden"
            >
              <Icon name="logout" />
            </button>
          </div>
        </header>
        <main className="dashboard" id="overview">
          <section className="page-intro">
            <div>
              <p className="section-kicker">Betriebsübersicht</p>
              <h1>Was heute wichtig ist.</h1>
              <p>
                Nutzung, Zuverlässigkeit und auffällige Konten auf einen Blick.
              </p>
            </div>
            <div className="range-control" aria-label="Zeitraum">
              <span>Zeitraum</span>
              {[7, 30, 90].map((option) => (
                <button
                  key={option}
                  className={days === option ? "selected" : ""}
                  onClick={() => setDays(option)}
                >
                  {option} Tage
                </button>
              ))}
            </div>
          </section>
          {error && (
            <div className="alert error page-alert" role="alert">
              {error}
              <button onClick={refresh}>Erneut versuchen</button>
            </div>
          )}
          <section className="metrics-grid" aria-label="Kennzahlen">
            <MetricCard
              label="Konten insgesamt"
              value={formatNumber(summary?.total_users)}
              detail={`${formatNumber(summary?.new_users_today)} seit gestern neu`}
              accent="blue"
            />
            <MetricCard
              label="Aktiv in 7 Tagen"
              value={formatNumber(summary?.active_users_7d)}
              detail={`${activeShare}% aller bekannten Konten`}
              accent="green"
            />
            <MetricCard
              label="Erfolgreiche Anmeldungen"
              value={formatNumber(summary?.login_count)}
              detail={`${returningRate}% wiederkehrende Nutzung`}
            />
            <MetricCard
              label="Erfasste Aktivität"
              value={formatDuration(summary?.total_active_seconds)}
              detail={`${formatDuration(summary?.average_active_seconds_per_user)} je Konto`}
            />
          </section>
          <section className="insight-grid">
            <article className="panel activity-panel">
              <div className="panel-head">
                <div>
                  <p className="section-kicker">Nutzungsrhythmus</p>
                  <h2>Anmeldungen im Zeitverlauf</h2>
                </div>
                <div className="chart-legend">
                  <i />
                  Erfolgreiche Anmeldungen
                </div>
              </div>
              <ActivityChart series={overview?.login_series || []} />
              <div className="chart-footer">
                <span>
                  Die letzten{" "}
                  {Math.min(14, overview?.login_series.length || days)} Tage
                </span>
                <span>Zeitraum: {days} Tage</span>
              </div>
            </article>
            <article className="panel attention-panel">
              <div className="panel-head">
                <div>
                  <p className="section-kicker">Reichweite</p>
                  <h2>Aktive Konten</h2>
                </div>
                <span className="status-label good">
                  <i />
                  Im Blick
                </span>
              </div>
              <div className="active-figure">
                <div
                  className="active-ring"
                  style={
                    {
                      "--share": `${activeShare * 3.6}deg`,
                    } as React.CSSProperties
                  }
                >
                  <div>
                    <strong>{activeShare}%</strong>
                    <span>in 7 Tagen aktiv</span>
                  </div>
                </div>
              </div>
              <div className="attention-list">
                <div>
                  <span>
                    <i className="blue" />
                    Letzte 24 Stunden
                  </span>
                  <b>{formatNumber(summary?.active_users_24h)}</b>
                </div>
                <div>
                  <span>
                    <i className="green" />
                    Letzte 7 Tage
                  </span>
                  <b>{formatNumber(summary?.active_users_7d)}</b>
                </div>
                <div>
                  <span>
                    <i className="grey" />
                    Ruhende Konten
                  </span>
                  <b>{formatNumber(summary?.dormant_users)}</b>
                </div>
              </div>
            </article>
          </section>
          <section className="runtime-strip" aria-label="Systemzustand">
            <div className="runtime-title">
              <span className="signal-dot" />
              <div>
                <b>System läuft</b>
                <small>Keine akute Störung erkannt</small>
              </div>
            </div>
            <div>
              <span>Datenanbieter</span>
              <b>{overview?.runtime.provider || "—"}</b>
            </div>
            <div>
              <span>Session-Cache</span>
              <b>{overview?.runtime.session_cache || "—"}</b>
            </div>
            <div>
              <span>Warteschlange</span>
              <b>
                {overview?.runtime.queue
                  ? `${overview.runtime.queue.pending_tasks} offen · ${overview.runtime.queue.active_tasks} aktiv`
                  : "Nicht verfügbar"}
              </b>
            </div>
            <button onClick={refresh}>
              <Icon name="refresh" size={15} />
              Aktualisieren
            </button>
          </section>
          <section className="panel users-panel" id="users">
            <div className="panel-head users-head">
              <div>
                <p className="section-kicker">Kontenverzeichnis</p>
                <h2>Nutzer untersuchen</h2>
                <p>
                  Alle Konten, die sich mindestens einmal erfolgreich angemeldet
                  haben.
                </p>
              </div>
              <span className="result-count">
                <b>{formatNumber(users.length)}</b> angezeigt
              </span>
            </div>
            <div className="filters">
              <label className="search-box">
                <Icon name="search" size={17} />
                <input
                  aria-label="Konten durchsuchen"
                  placeholder="Name, Benutzername oder E-Mail suchen"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <select
                aria-label="Nach Aktivität filtern"
                value={state}
                onChange={(event) => setState(event.target.value)}
              >
                <option value="">Alle Aktivitätsstände</option>
                <option value="active">Aktiv</option>
                <option value="inactive">Inaktiv</option>
                <option value="dormant">Ruhend</option>
              </select>
            </div>
            {loading ? (
              <div className="table-empty loading">
                <i />
                <strong>Konten werden geladen</strong>
                <span>
                  Die aktuellen Daten kommen direkt aus der LANIS API.
                </span>
              </div>
            ) : users.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Konto</th>
                      <th>Schule</th>
                      <th>Status</th>
                      <th>Zuletzt aktiv</th>
                      <th>Anmeldungen</th>
                      <th>Aktivzeit</th>
                      <th>
                        <span className="sr-only">Öffnen</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr
                        key={user.user_id}
                        onClick={() => openUser(user)}
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            void openUser(user);
                          }
                        }}
                      >
                        <td>
                          <div className="account-cell">
                            <span className="avatar">
                              {(user.display_name || user.username)
                                .slice(0, 1)
                                .toUpperCase()}
                            </span>
                            <div>
                              <strong>
                                {user.display_name || user.username}
                              </strong>
                              <span>{user.email || user.username}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="school-id">{user.school_id}</span>
                        </td>
                        <td>
                          <span
                            className={`state-label ${user.activity_state}`}
                          >
                            <i />
                            {user.activity_state === "active"
                              ? "Aktiv"
                              : user.activity_state === "inactive"
                                ? "Inaktiv"
                                : "Ruhend"}
                          </span>
                        </td>
                        <td>{formatDate(user.last_seen)}</td>
                        <td className="number-cell">
                          {formatNumber(user.login_count)}
                        </td>
                        <td>{formatDuration(user.total_active_seconds)}</td>
                        <td>
                          <Icon name="chevron" size={16} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="table-empty">
                <strong>Keine passenden Konten</strong>
                <span>
                  Ändere die Suche oder entferne den Aktivitätsfilter.
                </span>
              </div>
            )}
          </section>
        </main>
      </div>
      {selected && (
        <>
          <button
            className="scrim"
            onClick={() => setSelected(null)}
            aria-label="Kontodetails schließen"
          />
          <UserDrawer
            detail={selected}
            token={token}
            onClose={() => setSelected(null)}
          />
        </>
      )}
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem(TOKEN_KEY) || "",
  );
  const authenticated = useMemo(() => Boolean(token), [token]);
  function acceptToken(value: string) {
    sessionStorage.setItem(TOKEN_KEY, value);
    setToken(value);
  }
  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken("");
  }
  return authenticated ? (
    <Dashboard token={token} onLogout={logout} />
  ) : (
    <LoginScreen onLogin={acceptToken} />
  );
}
