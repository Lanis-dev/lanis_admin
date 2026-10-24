import { FormEvent, useEffect, useRef, useState } from 'react'
import { AnalyticsQuality, Diagnostic, Investigation, getAnalyticsQuality, investigateAccount, readDiagnostic, readRequestDiagnostics } from './api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const time = (stamp: number) => new Date(stamp * 1000).toLocaleString('de-DE')
export function InvestigationPage({ token }: { token: string }) {
  const [reference, setReference] = useState('')
  const [account, setAccount] = useState<Investigation | null>(null)
  const [details, setDetails] = useState<Diagnostic[]>([])
  const [quality, setQuality] = useState<AnalyticsQuality | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const controller = useRef<AbortController>()
  useEffect(() => {
    const abort = new AbortController()
    getAnalyticsQuality(token, abort.signal).then(setQuality).catch(e => { if (!abort.signal.aborted) setError(e.message) })
    return () => { abort.abort(); controller.current?.abort() }
  }, [token])
  async function lookup(value: string, reveal = false) {
    controller.current?.abort()
    const current = new AbortController(); controller.current = current
    setBusy(true); setError(''); setDetails([])
    if (!reveal) setAccount(null)
    try {
      if (/^la_[a-f0-9]{32}$/.test(value) || /^\d{1,10}:[^/]{1,120}$/.test(value)) {
        const result = await investigateAccount(token, value, current.signal)
        if (!current.signal.aborted) setAccount(result)
      } else if (/^ld_[a-f0-9]{32}$/.test(value)) {
        const result = await readDiagnostic(token, value, current.signal)
        if (!current.signal.aborted) setDetails([result])
      } else if (/^[a-f0-9]{8}-[a-f0-9-]{27}$/.test(value)) {
        const result = await readRequestDiagnostics(token, value, current.signal)
        if (!current.signal.aborted) setDetails(result.diagnostics)
      } else throw new Error('Bitte gib Schul-ID:Benutzername, eine Kontokennung (la_…), Diagnosekennung (ld_…) oder Anfrage-UUID ein.')
    } catch (e) { if (!current.signal.aborted) setError(e instanceof Error ? e.message : 'Abruf fehlgeschlagen.') }
    finally { if (!current.signal.aborted) setBusy(false) }
  }
  function submit(e: FormEvent) { e.preventDefault(); void lookup(reference.trim()) }
  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">Fehler untersuchen</h1><p className="mt-1 text-sm text-surface-500">PostHog-Referenzen mit Konten und technischen Anfragen verbinden. Jeder Abruf wird protokolliert.</p></div>
    {quality && <Card><CardHeader><CardTitle>Erfassung und Warnungen</CardTitle><CardDescription>{quality.coverage}</CardDescription></CardHeader><CardContent className="space-y-3"><div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">{[[quality.linked_accounts, 'Verknüpfte Konten'], [quality.requests, 'Anfragen · 5 Min.'], [quality.server_failures, 'Serverfehler · 5 Min.'], [quality.diagnostics, 'Diagnosen · 5 Min.']].map(([value, label]) => <div key={String(label)}><strong className="text-xl">{value}</strong><p className="text-xs text-surface-500">{label}</p></div>)}</div>{quality.alerts.length ? quality.alerts.map(a => <p key={a.kind} role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{a.message}</p>) : <p className="text-sm text-surface-500">Keine Schwellenwertwarnungen im aktuellen Zeitfenster. Geringe Erfassung beweist keine Fehlerfreiheit.</p>}<Button variant="outline" onClick={() => { void getAnalyticsQuality(token).then(setQuality).catch(e => setError(e.message)) }}>Aktualisieren</Button></CardContent></Card>}
    <Card><CardHeader><CardTitle>Referenz nachschlagen</CardTitle><CardDescription>Details werden erst auf ausdrücklichen Abruf entschlüsselt. Sie können sensible Angaben enthalten und verfallen spätestens nach sieben Tagen.</CardDescription></CardHeader><CardContent><form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row"><label className="flex-1 text-sm">Konto (Schul-ID:Benutzername), Diagnose oder Anfrage<Input className="mt-2 font-mono" value={reference} onChange={e => setReference(e.target.value)} placeholder="la_… / ld_… / Anfrage-UUID" required /></label><Button className="self-end" disabled={busy}>{busy ? 'Wird geladen…' : 'Untersuchen'}</Button></form></CardContent></Card>
    {error && <p role="alert" className="rounded-lg border border-red-200 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
    {account && <><Card><CardHeader><CardTitle>Konto {account.user_id}</CardTitle><CardDescription className="break-all">{account.account_ref}</CardDescription></CardHeader><CardContent className="space-y-3"><h2 className="font-semibold">Fehlerberichte</h2>{account.diagnostics.length ? account.diagnostics.map(d => <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm dark:border-surface-700" key={d.diagnostic_id}><div><p>{d.kind} · {time(d.created_at)}</p><p className="break-all font-mono text-xs text-surface-500">{d.diagnostic_id}</p></div><Button variant="outline" disabled={busy} onClick={() => void lookup(d.diagnostic_id, true)}>Details entschlüsseln</Button></div>) : <p className="text-sm text-surface-500">Keine aktuellen Fehlerberichte.</p>}</CardContent></Card><Card><CardHeader><CardTitle>Letzte technische Anfragen</CardTitle><CardDescription>Bis zu 100 erfasste Anfragen, ohne Inhalte oder Suchwerte. HTTP-Erfolg beweist keine erfolgreiche Nutzeraktion.</CardDescription></CardHeader><CardContent className="space-y-2">{account.recent_requests.map(r => <div key={r.request_id} className="rounded-lg border p-3 text-sm dark:border-surface-700"><p className="break-all"><strong>{r.status}</strong> · {r.method} {r.endpoint} · {r.duration_ms} ms</p><p className="mt-1 text-xs text-surface-500">{time(r.created_at)}</p><button className="mt-1 break-all text-left font-mono text-xs text-primary-600 underline" onClick={() => void lookup(r.request_id, true)}>{r.request_id}</button></div>)}</CardContent></Card></>}
    {details.map(d => <Card key={d.diagnostic_id}><CardHeader><CardTitle>Entschlüsselte Diagnose</CardTitle><CardDescription className="break-all">{d.user_id} · {time(d.created_at)} · {d.diagnostic_id}</CardDescription></CardHeader><CardContent><pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-surface-100 p-4 text-xs dark:bg-surface-950">{d.details.message}{'\n\n'}{d.details.stack}</pre><Button variant="outline" className="mt-3" onClick={() => setDetails([])}>Details ausblenden</Button></CardContent></Card>)}
  </div>
}
