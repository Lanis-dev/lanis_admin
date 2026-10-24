import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Bug, Check, ChevronLeft, ChevronRight, Inbox, Lightbulb, MessageSquare, RefreshCw, RotateCcw } from 'lucide-react'
import { FeedbackReport, getFeedback, setFeedbackStatus } from './api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type FeedbackStatus = 'open' | 'done'

const categoryLabels: Record<FeedbackReport['category'], string> = {
  feature: 'Funktionsidee',
  bug: 'Fehlerbericht',
  general: 'Allgemeines Feedback',
}

function reportDate(value: string) {
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function FeedbackCategoryIcon({ category, size = 15 }: { category: FeedbackReport['category']; size?: number }) {
  if (category === 'bug') return <Bug size={size} />
  if (category === 'feature') return <Lightbulb size={size} />
  return <MessageSquare size={size} />
}

export function FeedbackPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [status, setStatus] = useState<FeedbackStatus>('open')
  const [reports, setReports] = useState<FeedbackReport[]>([])
  const [total, setTotal] = useState(0)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)
  const [offset, setOffset] = useState(0)
  const [reloadVersion, setReloadVersion] = useState(0)
  const requestGeneration = useRef(0)
  const pageSize = 50

  const load = useCallback(async () => {
    const generation = ++requestGeneration.current
    setLoading(true)
    setError('')
    setReports([])
    setTotal(0)
    setSelectedId(null)
    try {
      const result = await getFeedback(token, status, offset, pageSize)
      if (generation !== requestGeneration.current) return
      setReports(result.reports)
      setTotal(result.total)
      setSelectedId((current) => result.reports.some((report) => report.id === current)
        ? current
        : result.reports[0]?.id ?? null)
    } catch (reason) {
      if (generation !== requestGeneration.current) return
      if (/401|403|admin session|unauthorized/i.test(String(reason))) onLogout()
      else setError(reason instanceof Error ? reason.message : 'Feedback konnte nicht geladen werden.')
    } finally {
      if (generation === requestGeneration.current) setLoading(false)
    }
  }, [token, status, offset, onLogout, reloadVersion])

  useEffect(() => {
    void load()
    return () => { requestGeneration.current += 1 }
  }, [load])

  const selectedReport = reports.find((report) => report.id === selectedId) || null

  async function changeStatus(report: FeedbackReport, nextStatus: FeedbackStatus) {
    setSavingId(report.id)
    setError('')
    try {
      const result = await setFeedbackStatus(token, report.id, nextStatus)
      if (nextStatus === status) {
        setReports((current) => current.map((item) => item.id === report.id ? result.report : item))
      } else {
        setStatus(nextStatus)
        setOffset(0)
        setSelectedId(null)
      }
      setReloadVersion((current) => current + 1)
    } catch (reason) {
      if (/401|403|admin session|unauthorized/i.test(String(reason))) onLogout()
      else setError(reason instanceof Error ? reason.message : 'Status konnte nicht gespeichert werden.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-primary-600">Eingang</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">Feedback</h1>

        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={15} className={`mr-2 ${loading ? 'animate-spin' : ''}`} />Aktualisieren
        </Button>
      </div>

      <div className="flex items-center gap-2 border-b border-surface-200 dark:border-surface-800">
        {(['open', 'done'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => { setStatus(value); setOffset(0) }}
            aria-pressed={status === value}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${status === value ? 'border-primary-600 text-primary-700 dark:text-primary-300' : 'border-transparent text-surface-500 hover:text-surface-800 dark:hover:text-surface-200'}`}
          >
            {value === 'open' ? 'Offen' : 'Erledigt'}
            {status === value && <span className="rounded-full bg-surface-100 px-2 py-0.5 text-[11px] tabular-nums text-surface-600 dark:bg-surface-800 dark:text-surface-300">{total}</span>}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"><AlertCircle size={16} />{error}</div>}

      {loading ? (
        <Card><CardContent className="flex min-h-64 items-center justify-center text-sm text-surface-500">Feedback wird geladen …</CardContent></Card>
      ) : reports.length === 0 ? (
        <Card><CardContent className="flex min-h-72 flex-col items-center justify-center px-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"><Inbox size={22} /></span>
          <h2 className="mt-4 text-base font-semibold text-surface-900 dark:text-surface-100">{status === 'open' ? 'Der Eingang ist leer' : 'Noch nichts abgeschlossen'}</h2>

        </CardContent></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.2fr)]">
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-surface-100 dark:border-surface-800">
              <CardTitle className="text-base">{status === 'open' ? 'Offene Rückmeldungen' : 'Abgeschlossen'}</CardTitle>
              <CardDescription>{total} {total === 1 ? 'Eintrag' : 'Einträge'}</CardDescription>
            </CardHeader>
            <div className="max-h-[70vh] overflow-y-auto p-2">
              {reports.map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => setSelectedId(report.id)}
                  aria-current={selectedId === report.id ? 'true' : undefined}
                  className={`mb-1 w-full rounded-xl p-3 text-left transition-colors ${selectedId === report.id ? 'bg-primary-50 ring-1 ring-primary-200 dark:bg-primary-950/50 dark:ring-primary-900' : 'hover:bg-surface-50 dark:hover:bg-surface-800/70'}`}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-surface-500">
                      <FeedbackCategoryIcon category={report.category} />
                      <span className="truncate">{categoryLabels[report.category]}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-surface-400">{reportDate(report.created_at)}</span>
                  </span>
                  <span className="mt-2 block truncate text-sm font-semibold text-surface-900 dark:text-surface-100">{report.title}</span>
                  <span className="mt-1 block line-clamp-2 text-xs leading-5 text-surface-500 dark:text-surface-400">{report.details}</span>
                </button>
              ))}
            </div>
          </Card>

          {selectedReport ? (
            <Card className="self-start">
              <CardHeader className="border-b border-surface-100 dark:border-surface-800">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={selectedReport.category === 'bug' ? 'warning' : selectedReport.category === 'feature' ? 'secondary' : 'outline'}>
                    <span className="mr-1.5 inline-flex align-middle"><FeedbackCategoryIcon category={selectedReport.category} size={13} /></span>{categoryLabels[selectedReport.category]}
                  </Badge>
                  <Badge variant={selectedReport.status === 'done' ? 'success' : 'muted'}>{selectedReport.status === 'done' ? 'Erledigt' : 'Offen'}</Badge>
                  <span className="ml-auto text-xs text-surface-400">#{selectedReport.id}</span>
                </div>
                <CardTitle className="pt-3 text-lg leading-snug">{selectedReport.title}</CardTitle>
                <CardDescription>Eingegangen am {reportDate(selectedReport.created_at)}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 pt-5">
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-surface-700 dark:text-surface-300">{selectedReport.details}</p>
                {selectedReport.support_context && <div className="mt-4 space-y-2 rounded-lg border p-3 text-xs dark:border-surface-700"><h3 className="font-semibold">Freiwillig angehängter technischer Kontext</h3><p className="break-all">Version: {selectedReport.support_context.release} · {selectedReport.support_context.page}</p>{selectedReport.support_context.request_ids.map(id => <p className="break-all font-mono" key={id}>{id}</p>)}<a className="text-primary-600 underline" href="#investigation">Anfragekennung untersuchen</a></div>}
                <div className="grid gap-3 border-t border-surface-100 pt-4 text-xs dark:border-surface-800 sm:grid-cols-2">
                  <div><p className="font-medium text-surface-500">Eingereicht von</p><p className="mt-1 break-all font-mono text-surface-800 dark:text-surface-200">{selectedReport.submitter_user_id}</p></div>
                  <div><p className="font-medium text-surface-500">Seite</p><p className="mt-1 break-all font-mono text-surface-800 dark:text-surface-200">{selectedReport.page || 'Nicht angegeben'}</p></div>
                </div>
                {selectedReport.done_at && <p className="text-xs text-surface-400">Abgeschlossen am {reportDate(selectedReport.done_at)}{selectedReport.done_by ? ` von ${selectedReport.done_by}` : ''}</p>}
                <div className="flex justify-end border-t border-surface-100 pt-4 dark:border-surface-800">
                  {selectedReport.status === 'open' ? (
                    <Button onClick={() => void changeStatus(selectedReport, 'done')} disabled={savingId === selectedReport.id}>
                      <Check size={15} className="mr-2" />{savingId === selectedReport.id ? 'Wird gespeichert …' : 'Als erledigt markieren'}
                    </Button>
                  ) : (
                    <Button variant="outline" onClick={() => void changeStatus(selectedReport, 'open')} disabled={savingId === selectedReport.id}>
                      <RotateCcw size={15} className="mr-2" />{savingId === selectedReport.id ? 'Wird gespeichert …' : 'Wieder öffnen'}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : <Card className="flex min-h-64 items-center justify-center text-sm text-surface-500">Wähle eine Rückmeldung aus der Liste.</Card>}
        </div>
      )}
      {!loading && (total > pageSize || offset > 0) && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-sm text-surface-500">{total === 0 ? '0' : Math.min(offset + 1, total)}–{Math.min(offset + reports.length, total)} von {total}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setOffset((current) => Math.max(0, current - pageSize))} disabled={offset === 0}>
              <ChevronLeft size={15} className="mr-1" /> Zurück
            </Button>
            <Button variant="outline" size="sm" onClick={() => setOffset((current) => current + pageSize)} disabled={offset + reports.length >= total}>
              Weiter <ChevronRight size={15} className="ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
