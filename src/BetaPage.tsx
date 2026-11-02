import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Download, Copy, Smartphone } from 'lucide-react'
import { approveBetaRequests, BetaRequest, exportBetaRequests, getBetaRequests } from './api'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'

const timestamp = (value: number) => new Date(value * 1000).toLocaleString('de-DE')
export function BetaPage({ token }: { token: string }) {
  const [rows, setRows] = useState<BetaRequest[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState('pending')
  const [search, setSearch] = useState('')
  const [existing, setExisting] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [approval, setApproval] = useState<BetaRequest[] | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!approval || !dialog.current) return
    const previous = document.activeElement as HTMLElement | null
    const node = dialog.current
    node.showModal()
    return () => { node.close(); previous?.focus() }
  }, [approval])
  async function load() {
    setLoading(true)
    try { setRows((await getBetaRequests(token)).requests); setSelected(new Set()); setError('') }
    catch (error) { setError(error instanceof Error ? error.message : 'Anmeldungen konnten nicht geladen werden.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [token])
  const pending = rows.filter(row => !row.approved_at)
  const shown = rows.filter(row => (filter === 'all' || (filter === 'pending' ? !row.approved_at : row.approved_at)) && row.email.toLowerCase().includes(search.toLowerCase()))
  async function approve() {
    if (!approval) return
    setBusy(true); setError(''); setNotice('')
    try { await approveBetaRequests(token, approval); setApproval(null); setNotice('Freigeschaltet. Die Einladung erscheint beim nächsten Android-Browser-Besuch.'); await load() }
    catch (error) { setError(error instanceof Error ? error.message : 'Freigabe fehlgeschlagen.') }
    finally { setBusy(false) }
  }
  async function exportList() {
    setBusy(true); setError(''); setNotice('')
    try {
      const addresses = existing.split(/[\s,;]+/).filter(Boolean)
      const { csv } = await exportBetaRequests(token, addresses)
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'lanis-closed-beta.csv'; anchor.click(); URL.revokeObjectURL(url)
      setNotice('CSV erstellt. Keine Anmeldung wurde dadurch freigeschaltet.')
    } catch (error) { setError(error instanceof Error ? error.message : 'Export fehlgeschlagen.') }
    finally { setBusy(false) }
  }
  return <div className="space-y-6">
    <div><div className="mb-2 flex items-center gap-2 text-sm text-primary-600"><Smartphone size={18} />Android-App</div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Geschlossene Beta</h1><p className="mt-2 text-sm text-surface-500">{pending.length} ausstehend · {rows.length - pending.length} freigeschaltet</p></div>
    <Card><CardHeader><CardTitle>Erst in Google Play hinzufügen, dann freischalten</CardTitle><CardDescription>Die Freigabe bestätigt nur die Aufnahme in die Tester-Liste. Sie belegt weder Testbeitritt noch Installation oder 14 Tage Teilnahme.</CardDescription></CardHeader><CardContent className="space-y-4">
      <p className="text-sm">1. Ausstehende Adressen kopieren oder CSV vorbereiten. 2. In Play Console zur Liste des geschlossenen Tests hinzufügen und speichern. 3. Genau diese Anmeldungen hier als „Freigeschaltet“ markieren.</p>
      <Button variant="outline" disabled={busy || !pending.length} onClick={async () => { try { await navigator.clipboard.writeText(pending.map(row => row.email).join('\n')); setNotice('Ausstehende Adressen kopiert.') } catch { setError('Kopieren fehlgeschlagen. Nutze den CSV-Export.') } }}><Copy size={16} className="mr-2" />Ausstehende Adressen kopieren</Button>
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"><strong>CSV-Uploads können die bestehende Play-Console-Liste ersetzen.</strong> Füge vor dem Export alle bisherigen Tester-Adressen hinzu. Der Export enthält diese, alle hier freigeschalteten und alle ausstehenden Adressen. Prüfe die vollständige Liste vor dem Upload.</div>
      <label className="block space-y-2 text-sm font-medium">Bisherige Tester-Adressen aus Play Console<textarea className="min-h-24 w-full rounded-xl border border-surface-300 bg-transparent p-3 font-normal dark:border-surface-700" value={existing} onChange={event => { setExisting(event.target.value); setConfirmed(false) }} placeholder="Eine Adresse pro Zeile" /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-1" />Ich habe alle bisherigen Tester-Adressen übernommen oder geprüft, dass die Liste noch leer ist.</label>
      <Button className="h-auto whitespace-normal text-left" variant="outline" disabled={busy || !confirmed || loading} onClick={() => void exportList()}><Download size={16} className="mr-2" />Vollständige CSV ohne BOM exportieren</Button>
    </CardContent></Card>
    {error && <div role="alert" className="rounded-xl border border-red-300 p-4 text-sm text-red-700 dark:text-red-300">{error} <Button variant="ghost" onClick={() => void load()}>Neu laden</Button></div>}
    {notice && <p role="status" className="rounded-xl border border-primary-200 bg-primary-50 p-4 text-sm dark:border-primary-800 dark:bg-primary-950">{notice}</p>}
    <Card><CardHeader><CardTitle>Anmeldungen</CardTitle><div className="flex flex-col gap-3 pt-3 sm:flex-row"><Input aria-label="E-Mail-Adresse suchen" placeholder="E-Mail-Adresse suchen" value={search} onChange={event => setSearch(event.target.value)} /><Select aria-label="Status filtern" value={filter} onChange={event => { setFilter(event.target.value); setSelected(new Set()) }}><option value="pending">Ausstehend</option><option value="approved">Freigeschaltet</option><option value="all">Alle</option></Select><Button disabled={busy || !selected.size} onClick={() => setApproval(pending.filter(row => selected.has(row.request_id)))}>Auswahl freischalten ({selected.size})</Button></div></CardHeader><CardContent>
      {loading ? <p role="status" className="py-8 text-sm text-surface-500">Anmeldungen werden geladen…</p> : !shown.length ? <p className="py-8 text-sm text-surface-500">Keine passenden Anmeldungen.</p> : <div className="divide-y divide-surface-200 dark:divide-surface-800">{shown.map(row => <div key={row.request_id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center"><div className="flex min-w-0 flex-1 items-start gap-3">{!row.approved_at && <input aria-label={`${row.email} auswählen`} type="checkbox" checked={selected.has(row.request_id)} onChange={event => { const next = new Set(selected); event.target.checked ? next.add(row.request_id) : next.delete(row.request_id); setSelected(next) }} className="mt-1" />}<div className="min-w-0"><p className="break-all text-sm font-medium">{row.email}</p><p className="mt-1 text-xs text-surface-500">Angemeldet {timestamp(row.created_at)} · Geändert {timestamp(row.updated_at)}</p>{row.approved_at && <p className="mt-1 text-xs text-surface-500">Freigeschaltet {timestamp(row.approved_at)}</p>}</div></div>{row.approved_at ? <Badge variant="success">Freigeschaltet</Badge> : <Button variant="outline" disabled={busy} onClick={() => setApproval([row])}><CheckCircle2 size={16} className="mr-2" />Freischalten</Button>}</div>)}</div>}
    </CardContent></Card>
    {approval && <dialog ref={dialog} aria-labelledby="beta-confirm-title" onCancel={event => { if (busy) event.preventDefault(); else setApproval(null) }} className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-surface-200 bg-white text-surface-900 shadow-xl backdrop:bg-black/50 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-100"><CardHeader><CardTitle id="beta-confirm-title">In Play Console hinzugefügt?</CardTitle><CardDescription>Bestätige die Freigabe für {approval.length} Adresse(n), nachdem du sie im geschlossenen Test gespeichert hast.</CardDescription></CardHeader><CardContent className="space-y-4"><ul className="max-h-48 overflow-auto text-sm">{approval.map(row => <li className="break-all" key={row.request_id}>{row.email}</li>)}</ul><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void approve()}>{busy ? 'Wird gespeichert…' : 'Ja, als freigeschaltet markieren'}</Button><Button variant="outline" disabled={busy} onClick={() => setApproval(null)}>Abbrechen</Button></div></CardContent></dialog>}
  </div>
}
