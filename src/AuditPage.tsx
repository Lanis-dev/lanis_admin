import { useMemo } from 'react'
import { Search, ShieldCheck } from 'lucide-react'
import { AuditEvent } from './api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const pageSize = 200
const actionLabels: Record<string, string> = {
  admin_login: 'Admin-Anmeldung',
  admin_step_up: 'Sicherheitsbestätigung',
  credential_reveal: 'Passwort angezeigt',
  uptime_check: 'Uptime-Check',
  user_view: 'Konto geöffnet',
  school_view: 'Schule geöffnet',
  audit_view: 'Audit geöffnet',
}

function date(value: string) {
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

type AuditPageProps = {
  events: AuditEvent[]
  total: number
  loading: boolean
  error: string
  query: string
  action: string
  offset: number
  onQueryChange: (value: string) => void
  onActionChange: (value: string) => void
  onOffsetChange: (value: number) => void
}

export function AuditPage({
  events,
  total,
  loading,
  error,
  query,
  action,
  offset,
  onQueryChange,
  onActionChange,
  onOffsetChange,
}: AuditPageProps) {
  const actions = useMemo(
    () => Array.from(new Set([...Object.keys(actionLabels), ...events.map((event) => event.action)])).sort(),
    [events],
  )
  const first = total ? offset + 1 : 0
  const last = Math.min(offset + events.length, total)
  const hasPrevious = offset > 0
  const hasNext = offset + events.length < total

  return <div className="space-y-6">
    <div>
      <p className="text-sm font-medium text-primary-600">Sicherheit</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-900 dark:text-surface-100">Audit-Log</h1>
      <p className="mt-1 text-sm text-surface-500">Nachvollziehbare Spuren für privilegierte Admin-Aktionen.</p>
    </div>
    <Card>
      <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base"><ShieldCheck size={17} className="text-primary-600" />Letzte Ereignisse</CardTitle>
          <CardDescription className="mt-1">{total} gespeicherte Ereignisse · sensible Werte werden nie protokolliert</CardDescription>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
            <Input className="pl-9" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Akteur oder Ziel suchen …" />
          </div>
          <Select className="w-44" value={action} onChange={(event) => onActionChange(event.target.value)}>
            <option value="">Alle Aktionen</option>
            {actions.map((value) => <option key={value} value={value}>{actionLabels[value] || value}</option>)}
          </Select>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? <div className="flex h-56 items-center justify-center text-sm text-surface-500">Audit-Ereignisse werden geladen …</div> : error ? <div role="alert" className="flex h-56 flex-col items-center justify-center gap-2 text-center"><ShieldCheck size={22} className="text-red-400" /><p className="text-sm font-medium text-red-600">Audit-Daten konnten nicht geladen werden.</p><p className="max-w-md text-xs text-surface-500">{error}</p></div> : events.length ? <>
          <div className="overflow-x-auto">
            <Table className="min-w-[720px]">
              <TableHeader><TableRow><TableHead>Zeitpunkt</TableHead><TableHead>Aktion</TableHead><TableHead>Akteur</TableHead><TableHead>Ziel</TableHead></TableRow></TableHeader>
              <TableBody>{events.map((event) => <TableRow key={event.id}><TableCell className="whitespace-nowrap text-xs text-surface-500">{date(event.occurred_at)}</TableCell><TableCell><Badge variant={event.action === 'credential_reveal' ? 'warning' : event.action === 'admin_login' ? 'success' : 'secondary'}>{actionLabels[event.action] || event.action}</Badge></TableCell><TableCell className="font-mono text-xs text-surface-600 dark:text-surface-300">{event.actor_user_id}</TableCell><TableCell className="font-mono text-xs text-surface-500">{event.target_user_id || '—'}</TableCell></TableRow>)}</TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between border-t border-surface-200 px-4 py-3 dark:border-surface-800">
            <p className="text-xs text-surface-500">{first}–{last} von {total}</p>
            <div className="flex gap-2"><Button variant="outline" size="sm" disabled={!hasPrevious} onClick={() => onOffsetChange(Math.max(0, offset - pageSize))}>Zurück</Button><Button variant="outline" size="sm" disabled={!hasNext} onClick={() => onOffsetChange(offset + pageSize)}>Weiter</Button></div>
          </div>
        </> : <div className="flex h-56 flex-col items-center justify-center gap-1 text-center"><ShieldCheck size={22} className="text-surface-300" /><p className="text-sm font-medium text-surface-600">Keine passenden Ereignisse</p><p className="text-xs text-surface-400">Passe die Suche oder den Aktionsfilter an.</p></div>}
      </CardContent>
    </Card>
    <p className="text-[11px] text-surface-400">Das Log ist unveränderlich über die Admin-Oberfläche. Aufbewahrung und Zugriff werden durch die Backend-Datenbank kontrolliert.</p>
  </div>
}
