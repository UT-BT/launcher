import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, CalendarPlus, EyeOff, RefreshCw, Save, SkipForward, Undo2, X, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/app/components/ui/input'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { ApiError, fetchAdminMaps, type AdminMapRow } from '@/app/utils/api'
import { dailyMapDayLabel } from '@/app/utils/dailyMap'
import {
  cancelDailyMap,
  excludeFromDailyMap,
  fetchDailyMapStaffOverview,
  liftDailyMapExclusion,
  planDailyMap,
  skipDailyMap,
  unplanDailyMap,
  updateDailyMapSettings,
  type DailyMapExclusion,
  type DailyMapInfo,
  type DailyMapSettings,
  type DailyMapSource,
  type DailyMapStaffOverview,
} from '@/app/utils/dailyMapApi'
import { formatAddedDate, formatCapTime } from '@/app/utils/format'
import { MapLink } from '../components/MapLink'
import { SectionShell } from '../components/SectionShell'
import { ActionButton, ConfirmDialog, Feedback, errMessage } from '../components/controls'
import { PANEL_LABEL } from '../components/shared'
import { TONE_CHIP } from '../components/tone'
import type { AdminSectionProps, Tone } from '../types'
import {
  bonusMonthOptions,
  bonusMonthStarted,
  bonusText,
  goalText,
  monthLabel,
  planDays,
  settingsChange,
  settingsDraft,
  sourceLabel,
  staffActionText,
  startLabel,
  withOpenMonth,
  type PlanDay,
  type StaffAction,
} from './dailyMapPlan'

const SEARCH_DELAY_MS = 250
const SEARCH_MIN_LENGTH = 2
const SEARCH_LIMIT = 100
const MATCHES_SHOWN = 8
const TOUCH_HEIGHT = 'touch:h-11'
const PANEL_CLASS = 'rounded-lg border border-hairline/10 bg-card/30 p-4 space-y-3'
const FIELD_CLASS =
  'h-9 w-full rounded-md border border-hairline/10 bg-card/50 px-3 text-sm text-foreground cursor-pointer focus:outline-none focus:border-accent-500/50 disabled:opacity-50 disabled:cursor-not-allowed'

const SOURCE_TONE: Record<DailyMapSource, Tone> = { auto: 'accent', new: 'emerald', forced: 'amber' }

type PanelId = 'today' | 'next' | 'days' | 'exclusions' | 'settings'
type SelectMap = AdminSectionProps['onMapSelect']

const PANEL_OF: Record<StaffAction['kind'], PanelId> = {
  cancel: 'today',
  skip: 'next',
  plan: 'days',
  unplan: 'days',
  exclude: 'exclusions',
  lift: 'exclusions',
}

interface Loaded {
  overview: DailyMapStaffOverview
  at: number
}

interface Notice {
  panel: PanelId
  message: string
  tone: Tone
}

function sendAction(token: string, action: StaffAction, reason: string): Promise<DailyMapStaffOverview> {
  switch (action.kind) {
    case 'cancel':
      return cancelDailyMap(token, action.day, reason)
    case 'skip':
      return skipDailyMap(token, action.day)
    case 'plan':
      return planDailyMap(token, action.day, action.map)
    case 'unplan':
      return unplanDailyMap(token, action.day)
    case 'exclude':
      return excludeFromDailyMap(token, action.map, reason)
    case 'lift':
      return liftDailyMapExclusion(token, action.map)
  }
}

function changedNothing(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 409
}

function Chip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium', TONE_CHIP[tone])}>
      {children}
    </span>
  )
}

function StaffOnly() {
  return (
    <Chip tone="amber">
      <EyeOff className="size-3" />
      Only staff can see this
    </Chip>
  )
}

function Panel({ title, badge, notice, children }: { title: string; badge?: ReactNode; notice: Notice | null; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={PANEL_CLASS}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={id} className={PANEL_LABEL}>
          {title}
        </h2>
        {badge}
      </div>
      {notice && (
        <div role={notice.tone === 'red' ? 'alert' : 'status'}>
          <Feedback message={notice.message} tone={notice.tone} />
        </div>
      )}
      {children}
    </section>
  )
}

function MapName({ name, onSelect }: { name: string; onSelect: SelectMap }) {
  return (
    <MapLink
      name={name}
      onSelect={onSelect}
      className="min-w-0 max-w-full overflow-visible whitespace-normal break-words text-sm font-semibold text-foreground touch:py-3"
    />
  )
}

function MapFacts({ map }: { map: DailyMapInfo }) {
  const facts = [
    map.difficulty > 0 ? `Difficulty ${map.difficulty}` : 'No difficulty yet',
    map.rating === null ? 'No rating yet' : `Rated ${map.rating} by ${map.reviews} ${map.reviews === 1 ? 'player' : 'players'}`,
  ]
  return (
    <p className="text-xs text-muted-foreground">
      {facts.join(' · ')}
      {' · '}
      {map.world_record === null ? (
        'No record yet'
      ) : (
        <>
          Record <span className="font-mono tabular-nums">{formatCapTime(map.world_record)}</span>
        </>
      )}
    </p>
  )
}

function Staff({ alias }: { alias: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
      by <PlayerInfo alias={alias} size="sm" presentation="name" />
    </span>
  )
}

function MapSearch({
  token,
  label,
  without,
  disabled,
  onPick,
}: {
  token: string
  label: string
  without?: ReadonlySet<string>
  disabled: boolean
  onPick: (map: string) => void
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ term: string; maps: AdminMapRow[]; error: string | null } | null>(null)
  const term = query.trim()
  const searching = term.length >= SEARCH_MIN_LENGTH

  useEffect(() => {
    if (!searching) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetchAdminMaps(token, { search: term, active: true, sort: 'name', order: 'asc', limit: SEARCH_LIMIT }, controller.signal)
        .then((maps) => {
          if (!controller.signal.aborted) setFound({ term, maps, error: null })
        })
        .catch((e) => {
          if (!controller.signal.aborted) setFound({ term, maps: [], error: errMessage(e) })
        })
    }, SEARCH_DELAY_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [token, term, searching])

  const current = searching && found?.term === term ? found : null
  const matches = (current?.maps ?? []).filter((map) => map.required_players === 1 && !without?.has(map.name))
  const shown = matches.slice(0, MATCHES_SHOWN)

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <Input
        id={id}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search active solo maps…"
        autoComplete="off"
        disabled={disabled}
        className={cn('h-9', TOUCH_HEIGHT)}
      />
      {searching && !current && <p className="text-xs text-muted-foreground">Searching…</p>}
      {current?.error && <Feedback message={`Couldn't search the maps: ${current.error}`} tone="red" />}
      {current && !current.error && shown.length === 0 && (
        <p className="text-xs text-muted-foreground break-words">No active solo map to choose matches “{term}”.</p>
      )}
      {shown.length > 0 && (
        <ul aria-label="Matching maps" className="rounded-md border border-hairline/10 bg-card/30 divide-y divide-hairline/5">
          {shown.map((map) => (
            <li key={map.name}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setQuery('')
                  onPick(map.name)
                }}
                className="w-full px-3 py-2 text-left text-sm text-foreground break-words cursor-pointer hover:bg-hairline/5 disabled:opacity-50 disabled:cursor-not-allowed touch:min-h-11"
              >
                {map.name} <span className="text-xs text-muted-foreground">· Difficulty {map.difficulty ?? '—'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {matches.length > shown.length && (
        <p className="text-xs text-muted-foreground">More maps match. Type more of the name to find yours.</p>
      )}
    </div>
  )
}

function TodayPanel({
  today,
  notice,
  disabled,
  onSelect,
  onAct,
}: {
  today: DailyMapStaffOverview['today']
  notice: Notice | null
  disabled: boolean
  onSelect: SelectMap
  onAct: (action: StaffAction) => void
}) {
  if (!today) {
    return (
      <Panel title="Today" notice={notice}>
        <p className="text-sm text-muted-foreground">No map is running today.</p>
      </Panel>
    )
  }
  const { day, source, cancel_reason: cancelReason } = today
  const cancelled = day.state === 'cancelled'
  const progress = Math.min(100, (day.goal.players / Math.max(1, day.goal.target)) * 100)
  return (
    <Panel
      title="Today"
      notice={notice}
      badge={
        <>
          <Chip tone={SOURCE_TONE[source]}>{sourceLabel(source)}</Chip>
          {day.hard && <Chip tone="red">Hard day</Chip>}
          {cancelled && <Chip tone="red">Cancelled</Chip>}
        </>
      }
    >
      <div>
        <MapName name={day.map.name} onSelect={onSelect} />
        <MapFacts map={day.map} />
        <p className="text-xs text-muted-foreground">
          {dailyMapDayLabel(day.day)} · started {startLabel(day.starts_at)} your time
          {!cancelled && `, ends ${startLabel(day.ends_at)}`}
        </p>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm text-foreground">{goalText(day.goal)}</p>
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-hairline/10">
          <div
            className={cn('h-full rounded-full', day.goal.reached ? 'bg-emerald-500' : 'bg-accent-500')}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
      {cancelled && cancelReason && <p className="text-sm text-muted-foreground break-words">Reason: {cancelReason}</p>}
      {day.state === 'live' && (
        <ActionButton
          tone="red"
          icon={XCircle}
          className={TOUCH_HEIGHT}
          disabled={disabled}
          onClick={() => onAct({ kind: 'cancel', day: day.day, map: day.map.name })}
        >
          Cancel this day
        </ActionButton>
      )}
    </Panel>
  )
}

function NextPanel({
  next,
  notice,
  disabled,
  onSelect,
  onAct,
}: {
  next: DailyMapStaffOverview['next']
  notice: Notice | null
  disabled: boolean
  onSelect: SelectMap
  onAct: (action: StaffAction) => void
}) {
  if (!next) {
    return (
      <Panel title="Next" notice={notice}>
        <p className="text-sm text-muted-foreground">No map is picked for the next day yet.</p>
      </Panel>
    )
  }
  return (
    <Panel
      title="Next"
      notice={notice}
      badge={
        <>
          <Chip tone={SOURCE_TONE[next.source]}>{sourceLabel(next.source)}</Chip>
          <StaffOnly />
        </>
      }
    >
      <div>
        <MapName name={next.map.name} onSelect={onSelect} />
        <MapFacts map={next.map} />
        <p className="text-xs text-muted-foreground">
          {dailyMapDayLabel(next.day)} · starts {startLabel(next.starts_at)} your time
        </p>
      </div>
      <ActionButton
        tone="amber"
        icon={SkipForward}
        className={TOUCH_HEIGHT}
        disabled={disabled}
        onClick={() => onAct({ kind: 'skip', day: next.day, map: next.map.name })}
      >
        Skip
      </ActionButton>
    </Panel>
  )
}

function DayRow({
  entry,
  token,
  open,
  disabled,
  excluded,
  onToggle,
  onSelect,
  onAct,
}: {
  entry: PlanDay
  token: string
  open: boolean
  disabled: boolean
  excluded: ReadonlySet<string>
  onToggle: () => void
  onSelect: SelectMap
  onAct: (action: StaffAction) => void
}) {
  const label = dailyMapDayLabel(entry.day)
  const { map, source } = entry
  return (
    <li aria-label={label} className="space-y-3 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-40 space-y-0.5">
          <p className="text-xs text-muted-foreground">
            {label}
            {entry.startsAt && ` · starts ${startLabel(entry.startsAt)} your time`}
          </p>
          {map && source ? (
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <MapName name={map} onSelect={onSelect} />
              <Chip tone={SOURCE_TONE[source]}>{sourceLabel(source)}</Chip>
              {entry.plannedBy && <Staff alias={entry.plannedBy} />}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{entry.isNext ? 'No map yet' : 'Free'}</p>
          )}
        </div>
        {map && source === 'forced' ? (
          <ActionButton
            icon={Undo2}
            className={TOUCH_HEIGHT}
            disabled={disabled}
            onClick={() => onAct({ kind: 'unplan', day: entry.day, map, isNext: entry.isNext })}
          >
            Take back
          </ActionButton>
        ) : (
          <ActionButton icon={open ? X : CalendarPlus} className={TOUCH_HEIGHT} disabled={disabled} onClick={onToggle}>
            {open ? 'Close' : 'Force a map'}
          </ActionButton>
        )}
      </div>
      {open && (
        <MapSearch
          token={token}
          label={`Map for ${label}`}
          disabled={disabled}
          onPick={(picked) =>
            onAct({ kind: 'plan', day: entry.day, map: picked, replaces: map, excluded: excluded.has(picked) })
          }
        />
      )}
    </li>
  )
}

function ExclusionRow({
  exclusion,
  disabled,
  onSelect,
  onAct,
}: {
  exclusion: DailyMapExclusion
  disabled: boolean
  onSelect: SelectMap
  onAct: (action: StaffAction) => void
}) {
  return (
    <li aria-label={exclusion.map} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-40 space-y-0.5">
        <MapName name={exclusion.map} onSelect={onSelect} />
        <p className="text-sm text-muted-foreground break-words">{exclusion.reason}</p>
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          {formatAddedDate(exclusion.excluded_at)}
          {exclusion.excluded_by && <Staff alias={exclusion.excluded_by} />}
        </div>
      </div>
      <ActionButton
        icon={Undo2}
        className={TOUCH_HEIGHT}
        disabled={disabled}
        onClick={() => onAct({ kind: 'lift', map: exclusion.map })}
      >
        Lift
      </ActionButton>
    </li>
  )
}

function SettingsForm({
  stored,
  now,
  disabled,
  saving,
  onSave,
}: {
  stored: DailyMapSettings
  now: number
  disabled: boolean
  saving: boolean
  onSave: (changes: Partial<DailyMapSettings>) => void
}) {
  const id = useId()
  const [typed, setTyped] = useState(() => settingsDraft(stored))
  const draft = withOpenMonth(typed, stored, now)
  const { changes, error } = settingsChange(draft, stored)
  const dirty = Object.keys(changes).length > 0
  const locked = bonusMonthStarted(stored.bonus_from, now)

  const goals = [
    { key: 'goal_players' as const, label: 'Shared goal' },
    { key: 'goal_players_hard' as const, label: 'Shared goal on a hard day' },
  ]

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {goals.map(({ key, label }) => (
          <div key={key} className="space-y-1.5">
            <label htmlFor={`${id}-${key}`} className="block text-xs font-medium text-muted-foreground">
              {label}
            </label>
            <Input
              id={`${id}-${key}`}
              inputMode="numeric"
              autoComplete="off"
              value={draft[key]}
              disabled={disabled}
              onChange={(e) => setTyped((current) => ({ ...current, [key]: e.target.value }))}
              className={cn('h-9', TOUCH_HEIGHT)}
            />
          </div>
        ))}
        <div className="space-y-1.5">
          <label htmlFor={`${id}-bonus`} className="block text-xs font-medium text-muted-foreground">
            First month with a bonus
          </label>
          {locked && stored.bonus_from ? (
            <Input id={`${id}-bonus`} value={monthLabel(stored.bonus_from)} disabled className={cn('h-9', TOUCH_HEIGHT)} />
          ) : (
            <select
              id={`${id}-bonus`}
              value={draft.bonus_from}
              disabled={disabled}
              onChange={(e) => setTyped((current) => ({ ...current, bonus_from: e.target.value }))}
              style={{ colorScheme: 'dark' }}
              className={cn(FIELD_CLASS, TOUCH_HEIGHT)}
            >
              {bonusMonthOptions(stored.bonus_from, now).map((option) => (
                <option key={option.value} value={option.value} className="bg-popover text-foreground">
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        A new goal applies from the next day on. {bonusText(draft.bonus_from || null, stored.bonus_from, now)}
      </p>
      {error && <Feedback message={error} tone="red" />}
      <ActionButton
        tone="emerald"
        icon={Save}
        className={TOUCH_HEIGHT}
        disabled={!dirty || disabled}
        loading={saving}
        onClick={() => onSave(changes)}
      >
        Save settings
      </ActionButton>
    </div>
  )
}

export function DailyMapSection({ userProfile, onMapSelect }: AdminSectionProps) {
  const token = userProfile?.accessToken ?? ''

  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [sending, setSending] = useState<PanelId | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [action, setAction] = useState<StaffAction | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const inFlight = useRef(false)

  const show = (overview: DailyMapStaffOverview) => setLoaded({ overview, at: Date.now() })

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError(null)
    fetchDailyMapStaffOverview(token, controller.signal)
      .then((overview) => {
        if (!controller.signal.aborted) show(overview)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setLoadError(errMessage(e))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [token, attempt])

  const overview = loaded?.overview ?? null
  const excluded = useMemo(() => new Set(overview?.exclusions.map((exclusion) => exclusion.map)), [overview])
  const days = useMemo(() => (overview ? planDays(overview) : []), [overview])
  const busy = loading || sending !== null

  const reloadAfter = async (panel: PanelId, error: unknown) => {
    try {
      show(await fetchDailyMapStaffOverview(token))
      setLoadError(null)
      setNotice({ panel, message: `${errMessage(error)} You see the current state now.`, tone: 'red' })
    } catch (reloadError) {
      setNotice({ panel, message: errMessage(error), tone: 'red' })
      setLoadError(errMessage(reloadError))
    }
  }

  const send = async (panel: PanelId, request: () => Promise<DailyMapStaffOverview>, done: string) => {
    if (inFlight.current) return
    inFlight.current = true
    setSending(panel)
    setNotice(null)
    setActionError(null)
    try {
      show(await request())
      setNotice({ panel, message: done, tone: 'emerald' })
      setLoadError(null)
      setAction(null)
      setOpenDay(null)
    } catch (e) {
      if (changedNothing(e)) {
        if (panel === 'settings') setNotice({ panel, message: errMessage(e), tone: 'red' })
        else setActionError(errMessage(e))
      } else {
        await reloadAfter(panel, e)
        setAction(null)
        setOpenDay(null)
      }
    } finally {
      inFlight.current = false
      setSending(null)
    }
  }

  const ask = (next: StaffAction) => {
    setActionError(null)
    setAction(next)
  }

  const confirm = (reason = '') => {
    if (action) void send(PANEL_OF[action.kind], () => sendAction(token, action, reason), staffActionText(action).done)
  }

  const noticeFor = (panel: PanelId) => (notice?.panel === panel ? notice : null)
  const retry = () => setAttempt((n) => n + 1)
  const text = action && staffActionText(action)

  return (
    <SectionShell
      title="Map of the Day"
      description="See and change what runs today, what comes next and which maps are never picked."
      icon={CalendarDays}
      actions={
        overview ? (
          <ActionButton icon={RefreshCw} className={TOUCH_HEIGHT} disabled={sending !== null} loading={loading} onClick={retry}>
            Refresh
          </ActionButton>
        ) : undefined
      }
    >
      {loadError && (
        <div className={PANEL_CLASS} role="alert">
          <Feedback message={`Couldn't load the Map of the Day: ${loadError}`} tone="red" />
          <ActionButton icon={RefreshCw} className={TOUCH_HEIGHT} disabled={busy} onClick={retry}>
            Retry
          </ActionButton>
        </div>
      )}
      {!overview && loading && <p className="text-sm text-muted-foreground">Loading the Map of the Day…</p>}
      {loaded && overview && (
        <div className="space-y-4">
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <TodayPanel today={overview.today} notice={noticeFor('today')} disabled={busy} onSelect={onMapSelect} onAct={ask} />
            <NextPanel next={overview.next} notice={noticeFor('next')} disabled={busy} onSelect={onMapSelect} onAct={ask} />
          </div>
          <Panel title={`The next ${days.length} days`} badge={<StaffOnly />} notice={noticeFor('days')}>
            <p className="text-xs text-muted-foreground">
              A day is named by its date in Berlin and starts at 19:00 there. A free day gets an automatic map 24 hours ahead.
            </p>
            <ul className="divide-y divide-hairline/5">
              {days.map((entry) => (
                <DayRow
                  key={entry.day}
                  entry={entry}
                  token={token}
                  open={openDay === entry.day}
                  disabled={busy}
                  excluded={excluded}
                  onToggle={() => setOpenDay((current) => (current === entry.day ? null : entry.day))}
                  onSelect={onMapSelect}
                  onAct={ask}
                />
              ))}
            </ul>
          </Panel>
          <Panel title="Never pick" notice={noticeFor('exclusions')}>
            <MapSearch
              token={token}
              label="Exclude a map"
              without={excluded}
              disabled={busy}
              onPick={(map) =>
                ask({ kind: 'exclude', map, isNextPick: overview.next?.map.name === map && overview.next.source !== 'forced' })
              }
            />
            {overview.exclusions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No map is excluded.</p>
            ) : (
              <ul aria-label="Excluded maps" className="divide-y divide-hairline/5">
                {overview.exclusions.map((exclusion) => (
                  <ExclusionRow key={exclusion.map} exclusion={exclusion} disabled={busy} onSelect={onMapSelect} onAct={ask} />
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Settings" notice={noticeFor('settings')}>
            <SettingsForm
              key={JSON.stringify(overview.settings)}
              stored={overview.settings}
              now={loaded.at}
              disabled={busy}
              saving={sending === 'settings'}
              onSave={(changes) => void send('settings', () => updateDailyMapSettings(token, changes), 'Settings saved.')}
            />
          </Panel>
        </div>
      )}
      <ConfirmDialog
        open={action !== null}
        title={text?.title ?? ''}
        message={
          <div className="space-y-3">
            <p className="break-words">{text?.message}</p>
            <Feedback message={actionError} tone="red" />
          </div>
        }
        confirmLabel={text?.confirm}
        cancelLabel={text?.dismiss}
        tone={text?.tone}
        withReason={text?.withReason}
        reasonRequired
        busy={sending !== null}
        onConfirm={confirm}
        onCancel={() => {
          if (!inFlight.current) setAction(null)
        }}
      />
    </SectionShell>
  )
}
