import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { BarChart3, CheckCircle2, Download, Eye, Link2, Play, RefreshCw, UserCheck, Users } from 'lucide-react'
import type { Person, RecapAnalytics, RecapRecompute } from '@/app/utils/api'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { useRecapStatus } from '@/app/components/recap/RecapStatusProvider'
import { DataTableCell, DataTableEmpty, DataTableHeaderCell, DataTableHeaderRow, DataTableRow, DataTableShell, type ResponsiveColumn } from '@/app/components/shared/DataTable'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { Input } from '@/app/components/ui/input'
import { CHART_CYAN } from '@/app/utils/chartColors'
import type { AdminOwnerPageProps } from '../types'
import { SectionShell } from '../components/SectionShell'
import { StatCard } from '../components/StatCard'
import { AdminCardFace, adminCardsPlaceholder } from '../components/AdminCardFace'
import { ActionButton, Feedback, errMessage, formatDateTime } from '../components/controls'
import { readAnalytics, recompute } from './recapAdminApi'
import { appendRecentPage, dropOffInStoryOrder, formatShare, recomputeRequest, slideLabel, sourceLabel, yearOptions } from './recapAdminView'

type RecentItem = RecapAnalytics['recent']['items'][number]
type MostViewed = RecapAnalytics['most_viewed'][number]

const SELECT_CLASS = 'px-3 py-2.5 bg-card/50 border border-hairline/10 rounded-lg text-sm font-medium text-foreground focus:outline-none focus:border-accent-500/50 cursor-pointer'
const PANEL_CLASS = 'rounded-xl border border-hairline/5 bg-card/30 p-4'

function YearSelect({ value, years, onChange, label }: { value: number | null; years: number[]; onChange: (year: number) => void; label: string }) {
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ colorScheme: 'dark' }}
      className={SELECT_CLASS}
    >
      {years.map((year) => (
        <option key={year} value={year} className="bg-popover text-foreground">{year}</option>
      ))}
    </select>
  )
}

function PersonCell({ person }: { person: Person }) {
  return <PlayerInfo userId={person.id} alias={person.alias} size="sm" />
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </div>
  )
}

function DropOffChart({ dropOff }: { dropOff: RecapAnalytics['drop_off'] }) {
  if (dropOff.length === 0) return <Feedback message="No views yet." />
  return (
    <div className={PANEL_CLASS} data-recap-drop-off>
      <div className="space-y-2">
        {dropOffInStoryOrder(dropOff).map((row) => (
          <div key={row.slide} className="flex items-center gap-3 text-sm" data-slide={row.slide}>
            <span className="w-28 shrink-0 truncate text-muted-foreground">{slideLabel(row.slide)}</span>
            <div className="flex-1 h-2 rounded-full bg-hairline/5 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${Math.min(1, Math.max(0, row.share)) * 100}%`, background: CHART_CYAN }} />
            </div>
            <span className="w-12 shrink-0 text-right tabular-nums">{formatShare(row.share)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Sources({ sources }: { sources: RecapAnalytics['sources'] }) {
  if (sources.length === 0) return <Feedback message="No views yet." />
  return (
    <div className={PANEL_CLASS} data-recap-sources>
      <div className="space-y-2">
        {[...sources].sort((a, b) => b.views - a.views).map((row) => (
          <div key={row.source} className="flex justify-between text-sm">
            <span className="text-muted-foreground">{sourceLabel(row.source)}</span>
            <span className="tabular-nums">{row.views.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function useColumns() {
  const [shown, setShown] = useState<Set<string> | null>(null)
  const onResolve = useCallback((ids: Set<string>) => setShown(ids), [])
  return { onResolve, visible: (id: string) => !shown || shown.has(id) }
}

function RecapTable<Row>({ label, columns, rows, rowKey, onOpen, empty }: {
  label: string
  columns: ResponsiveColumn<Row>[]
  rows: Row[]
  rowKey: (row: Row) => string
  onOpen: (row: Row) => void
  empty: string
}) {
  const { onResolve, visible } = useColumns()
  const shown = columns.filter((c) => visible(c.id))
  return (
    <DataTableShell
      className="!flex-none"
      responsive={{
        columns,
        onResolve,
        compactAriaLabel: label,
        cards: {
          rows,
          rowKey,
          face: (row) => <AdminCardFace columns={columns} row={row} />,
          onOpen,
          placeholder: adminCardsPlaceholder(false, rows.length === 0, empty),
        },
      }}
    >
      <DataTableHeaderRow>
        {shown.map((c) => <DataTableHeaderCell key={c.id} width={c.width}>{c.label}</DataTableHeaderCell>)}
      </DataTableHeaderRow>
      <tbody>
        {rows.length === 0 && <DataTableEmpty colSpan={shown.length} message={empty} />}
        {rows.map((row) => (
          <DataTableRow key={rowKey(row)}>
            {shown.map((c) => <DataTableCell key={c.id} width={c.width}>{c.cell?.(row)}</DataTableCell>)}
          </DataTableRow>
        ))}
      </tbody>
    </DataTableShell>
  )
}

function openColumn<Row>(open: (row: Row) => void): ResponsiveColumn<Row> {
  return {
    id: 'open', width: '7rem', required: true, tier: 'essential', label: 'Recap',
    cell: (row) => <ActionButton icon={Play} onClick={() => open(row)}>Open</ActionButton>,
  }
}

function RecomputeForm({ token, years }: { token: string; years: number[] }) {
  const [year, setYear] = useState<number | null>(years[0] ?? null)
  const [playerId, setPlayerId] = useState('')
  const [community, setCommunity] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<RecapRecompute | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (year == null && years.length > 0) setYear(years[0])
  }, [year, years])

  const submit = () => {
    const request = recomputeRequest({ year, playerId, community })
    setResult(null)
    if ('error' in request) {
      setError(request.error)
      return
    }
    setError(null)
    setBusy(true)
    recompute(token, request.body)
      .then(setResult)
      .catch((e) => setError(errMessage(e)))
      .finally(() => setBusy(false))
  }

  return (
    <Panel title="Recompute one player">
      <form
        className={PANEL_CLASS}
        data-recap-recompute
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <YearSelect label="Recompute year" value={year} years={years} onChange={setYear} />
          <Input
            aria-label="Player id"
            value={playerId}
            onChange={(e) => setPlayerId(e.target.value)}
            placeholder="Player id"
            inputMode="numeric"
            className="h-9 w-56 bg-card/30 border-hairline/10"
          />
          <label className="flex items-center gap-2 px-3 py-2 bg-card/50 border border-hairline/10 rounded-md text-sm text-foreground cursor-pointer hover:border-hairline/20">
            <input type="checkbox" className="accent-[var(--accent-500)] cursor-pointer" checked={community} onChange={(e) => setCommunity(e.target.checked)} />
            <span>Community too</span>
          </label>
          <ActionButton icon={RefreshCw} loading={busy} onClick={submit}>Recompute</ActionButton>
        </div>
        <div className="mt-3 space-y-2" aria-live="polite">
          {error && <Feedback tone="red" message={error} />}
          {result && (
            <Feedback
              tone="emerald"
              message={result.tier
                ? `Recomputed ${result.user_id} for ${result.year}: tier ${result.tier}, computed ${formatDateTime(result.computed_at)}${result.community ? ', community rebuilt' : ''}.`
                : `${result.user_id} has no recap for ${result.year} after the recompute${result.community ? '; community rebuilt' : ''}.`}
            />
          )}
        </div>
      </form>
    </Panel>
  )
}

export function RecapAdminPage({ userProfile }: AdminOwnerPageProps) {
  const token = userProfile?.accessToken ?? ''
  const { navigate } = useNavigation()
  const { status } = useRecapStatus()
  const years = yearOptions(status?.years)
  const [year, setYear] = useState<number | null>(years[0] ?? null)
  const [data, setData] = useState<RecapAnalytics | null>(null)
  const [recent, setRecent] = useState<RecentItem[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const load = useRef(0)

  useEffect(() => {
    if (year == null) return
    load.current += 1
    const controller = new AbortController()
    setData(null)
    setRecent([])
    setNext(null)
    setError(null)
    readAnalytics(token, year, undefined, controller.signal)
      .then((analytics) => {
        setData(analytics)
        setRecent(analytics.recent.items)
        setNext(analytics.recent.next)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(errMessage(e))
      })
    return () => controller.abort()
  }, [token, year])

  const loadMore = () => {
    if (year == null || !next) return
    const started = load.current
    setLoadingMore(true)
    readAnalytics(token, year, next)
      .then((analytics) => {
        if (load.current !== started) return
        setRecent((shown) => appendRecentPage(shown, analytics.recent.items))
        setNext(analytics.recent.next)
      })
      .catch((e) => {
        if (load.current === started) setError(errMessage(e))
      })
      .finally(() => setLoadingMore(false))
  }

  const openRecap = (person: Person) => {
    if (year != null) navigate('recap-player', { year, playerId: person.id })
  }

  const mostViewedColumns: ResponsiveColumn<MostViewed>[] = [
    { id: 'player', width: '16rem', required: true, tier: 'essential', label: 'Player', cell: (row) => <PersonCell person={row} /> },
    { id: 'views', width: '6rem', priority: 10, tier: 'essential', label: 'Views', cell: (row) => <span className="tabular-nums">{row.views.toLocaleString()}</span> },
    openColumn<MostViewed>(openRecap),
  ]

  const recentColumns: ResponsiveColumn<RecentItem>[] = [
    {
      id: 'viewer', width: '13rem', required: true, tier: 'essential', label: 'Viewer',
      cell: (row) => row.viewer ? <PersonCell person={row.viewer} /> : <span className="text-muted-foreground">Anonymous</span>,
    },
    { id: 'recap', width: '13rem', required: true, tier: 'essential', label: 'Recap of', cell: (row) => <PersonCell person={row.recap} /> },
    { id: 'source', width: '7rem', priority: 20, tier: 'detail', label: 'Source', cell: (row) => sourceLabel(row.source) },
    { id: 'furthest', width: '8rem', priority: 30, tier: 'detail', label: 'Furthest slide', cell: (row) => slideLabel(row.furthest_slide) },
    { id: 'finished', width: '6rem', priority: 40, tier: 'detail', label: 'Finished', cell: (row) => (row.finished ? 'Yes' : 'No') },
    { id: 'downloads', width: '6rem', priority: 50, tier: 'detail', label: 'Downloads', cell: (row) => <span className="tabular-nums">{row.card_downloads}</span> },
    { id: 'links', width: '6rem', priority: 60, tier: 'detail', label: 'Link copies', cell: (row) => <span className="tabular-nums">{row.link_copies}</span> },
    { id: 'time', width: '11rem', priority: 35, tier: 'detail', label: 'Time', cell: (row) => formatDateTime(row.started_at) },
    openColumn<RecentItem>((row) => openRecap(row.recap)),
  ]

  return (
    <SectionShell
      icon={BarChart3}
      title="Recap"
      description="How each year's Recap landed, and one-player recomputes."
      actions={years.length > 0 && <YearSelect label="Year" value={year} years={years} onChange={setYear} />}
    >
      {years.length === 0 && <Feedback message="No year is live." />}
      {error && <Feedback tone="red" message={error} />}
      {year != null && !data && !error && <Feedback message="Loading views..." />}
      {data && (
        <div className="space-y-6" data-recap-analytics={data.year}>
          <div className="grid grid-cols-2 xl:grid-cols-5 gap-3" data-recap-totals>
            <StatCard label="Views" value={data.totals.views.toLocaleString()} icon={Eye} />
            <StatCard label="Unique viewers" value={data.totals.unique_viewers.toLocaleString()} icon={Users} />
            <StatCard label="Completion rate" value={formatShare(data.totals.completion_rate)} icon={CheckCircle2} tone="emerald" />
            <StatCard label="Card downloads" value={data.totals.card_downloads.toLocaleString()} icon={Download} tone="amber" />
            <StatCard label="Link copies" value={data.totals.link_copies.toLocaleString()} icon={Link2} tone="amber" />
            <StatCard label="Players with a recap" value={data.players.with_recap.toLocaleString()} icon={Users} />
            <StatCard label="Opened their own" value={data.players.opened_own.toLocaleString()} icon={UserCheck} tone="emerald" />
          </div>
          <div className="grid lg:grid-cols-2 gap-3">
            <Panel title="Drop-off by slide"><DropOffChart dropOff={data.drop_off} /></Panel>
            <Panel title="Sources"><Sources sources={data.sources} /></Panel>
          </div>
          <Panel title="Most viewed">
            <RecapTable label="Most viewed" columns={mostViewedColumns} rows={data.most_viewed} rowKey={(row) => row.id} onOpen={openRecap} empty="No views yet." />
          </Panel>
          <Panel title="Recent views">
            <RecapTable label="Recent views" columns={recentColumns} rows={recent} rowKey={(row) => row.id} onOpen={(row) => openRecap(row.recap)} empty="No views yet." />
            {next && (
              <div className="flex justify-center pt-2">
                <ActionButton loading={loadingMore} onClick={loadMore}>Load more</ActionButton>
              </div>
            )}
          </Panel>
        </div>
      )}
      <RecomputeForm token={token} years={years} />
    </SectionShell>
  )
}
