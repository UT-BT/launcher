import { dailyMapDayLabel } from '@/app/utils/dailyMap'
import type { DailyMapGoal, DailyMapSettings, DailyMapSource, DailyMapStaffOverview } from '@/app/utils/dailyMapApi'
import type { Tone } from '../types'

const MS_PER_DAY = 86_400_000
const OFFERED_MONTHS = 12
const WHOLE_NUMBER = /^\d+$/

const MONTH_LABEL = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const SOURCE_LABELS: Record<DailyMapSource, string> = { auto: 'Automatic', new: 'New map', forced: 'Forced' }

export interface PlanDay {
  day: string
  isNext: boolean
  startsAt: string | null
  map: string | null
  source: DailyMapSource | null
  plannedBy: string | null
}

export type StaffAction =
  | { kind: 'cancel'; day: string; map: string }
  | { kind: 'skip'; day: string; map: string }
  | { kind: 'plan'; day: string; map: string; replaces: string | null; excluded: boolean }
  | { kind: 'unplan'; day: string; map: string; isNext: boolean }
  | { kind: 'exclude'; map: string; isNextPick: boolean }
  | { kind: 'lift'; map: string }

export interface StaffActionText {
  title: string
  message: string
  confirm: string
  dismiss?: string
  done: string
  tone: Extract<Tone, 'accent' | 'red'>
  withReason: boolean
}

export interface SettingsDraft {
  goal_players: string
  goal_players_hard: string
  bonus_from: string
}

export interface MonthOption {
  value: string
  label: string
}

function daysFrom(first: string, last: string): string[] {
  const from = Date.parse(first)
  const to = Date.parse(last)
  if (Number.isNaN(from) || Number.isNaN(to)) return []
  const count = Math.max(0, Math.round((to - from) / MS_PER_DAY) + 1)
  return Array.from({ length: count }, (_, index) => new Date(from + index * MS_PER_DAY).toISOString().slice(0, 10))
}

export function planDays({ next, planned, plannable }: DailyMapStaffOverview): PlanDay[] {
  const nextDay = next?.day ?? plannable.from
  return daysFrom(plannable.from, plannable.to).map((day) => {
    const plan = planned.find((entry) => entry.day === day)
    const entry = next?.day === day ? next : plan
    return {
      day,
      isNext: day === nextDay,
      startsAt: entry?.starts_at ?? null,
      map: entry?.map.name ?? null,
      source: entry?.source ?? null,
      plannedBy: plan?.planned_by ?? null,
    }
  })
}

export function sourceLabel(source: DailyMapSource): string {
  return SOURCE_LABELS[source]
}

export function startLabel(iso: string, timeZone?: string, locale?: string): string {
  const start = new Date(iso)
  if (Number.isNaN(start.getTime())) return '—'
  return start
    .toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone })
    .replace(/\u202f/g, ' ')
}

export function goalText({ players, target, reached }: DailyMapGoal): string {
  return reached ? `${players} players, goal of ${target} reached` : `${players} of ${target} players`
}

export function monthLabel(month: string): string {
  const start = new Date(`${month}-01T00:00:00Z`)
  return Number.isNaN(start.getTime()) ? month : MONTH_LABEL.format(start)
}

function monthsAfter(now: number, months: number): string {
  const date = new Date(now)
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)).toISOString().slice(0, 7)
}

export function bonusMonthStarted(month: string | null, now: number): boolean {
  return month !== null && month <= monthsAfter(now, 0)
}

export function bonusMonthOptions(stored: string | null, now: number): MonthOption[] {
  const offered = Array.from({ length: OFFERED_MONTHS + 1 }, (_, index) => monthsAfter(now, index))
  const months = stored && stored > offered[offered.length - 1] ? [...offered, stored] : offered
  return [{ value: '', label: 'No month yet' }, ...months.map((month) => ({ value: month, label: monthLabel(month) }))]
}

export function bonusText(month: string | null, stored: string | null, now: number): string {
  if (month === null) return 'Days give no points until a month is set. It can be this month or a later one.'
  if (!bonusMonthStarted(month, now)) return `Days give no points until ${monthLabel(month)}.`
  if (month !== stored) return `Every day of ${monthLabel(month)} gives points, also the days that are over. Once saved, this can’t be changed.`
  return `Days give points since ${monthLabel(month)}. A month that has started can’t be changed.`
}

export function settingsDraft(stored: DailyMapSettings): SettingsDraft {
  return {
    goal_players: String(stored.goal_players),
    goal_players_hard: String(stored.goal_players_hard),
    bonus_from: stored.bonus_from ?? '',
  }
}

export function withOpenMonth(draft: SettingsDraft, stored: DailyMapSettings, now: number): SettingsDraft {
  const isOver = draft.bonus_from !== '' && draft.bonus_from < monthsAfter(now, 0)
  const isClosed = bonusMonthStarted(stored.bonus_from, now) || isOver
  return isClosed ? { ...draft, bonus_from: stored.bonus_from ?? '' } : draft
}

function parsedGoal(text: string): number | null {
  const trimmed = text.trim()
  return WHOLE_NUMBER.test(trimmed) && Number(trimmed) >= 1 ? Number(trimmed) : null
}

export function settingsChange(
  draft: SettingsDraft,
  stored: DailyMapSettings
): { changes: Partial<DailyMapSettings>; error: string | null } {
  const goal = parsedGoal(draft.goal_players)
  const hardGoal = parsedGoal(draft.goal_players_hard)
  if (goal === null || hardGoal === null) return { changes: {}, error: 'A goal is a whole number of at least 1.' }
  const bonusFrom = draft.bonus_from || null
  return {
    changes: {
      ...(goal !== stored.goal_players && { goal_players: goal }),
      ...(hardGoal !== stored.goal_players_hard && { goal_players_hard: hardGoal }),
      ...(bonusFrom !== stored.bonus_from && { bonus_from: bonusFrom }),
    },
    error: null,
  }
}

function sentences(...parts: (string | false)[]): string {
  return parts.filter(Boolean).join(' ')
}

export function staffActionText(action: StaffAction): StaffActionText {
  const { map } = action
  switch (action.kind) {
    case 'cancel':
      return {
        title: 'Cancel today’s Map of the Day?',
        message: `${map} stops being Map of the Day now, and no other map takes its place today. Caps already made still count and nobody loses a streak.`,
        confirm: 'Cancel this day',
        dismiss: 'Keep it running',
        done: `Cancelled ${dailyMapDayLabel(action.day)}.`,
        tone: 'red',
        withReason: true,
      }
    case 'skip':
      return {
        title: 'Skip the next map?',
        message: `${map} won’t run on ${dailyMapDayLabel(action.day)}. Another map is drawn at once.`,
        confirm: 'Skip map',
        done: `Skipped ${map}.`,
        tone: 'red',
        withReason: false,
      }
    case 'plan':
      return {
        title: 'Force this map?',
        message: sentences(
          `${map} will be Map of the Day on ${dailyMapDayLabel(action.day)}.`,
          action.replaces !== null && `It replaces ${action.replaces}.`,
          action.excluded && 'It is on the Never pick list, but it can still be forced.'
        ),
        confirm: 'Force map',
        done: `${map} is planned for ${dailyMapDayLabel(action.day)}.`,
        tone: 'accent',
        withReason: false,
      }
    case 'unplan':
      return {
        title: 'Take this map back?',
        message: `${map} won’t run on ${dailyMapDayLabel(action.day)}. ${action.isNext ? 'An automatic map is drawn at once.' : 'The day is free again.'}`,
        confirm: 'Take back',
        done: `Took ${map} back.`,
        tone: 'red',
        withReason: false,
      }
    case 'exclude':
      return {
        title: 'Never pick this map?',
        message: sentences(
          `${map} is never picked automatically again, until someone lifts it.`,
          action.isNextPick && 'It is the next map, so another is drawn at once.'
        ),
        confirm: 'Never pick',
        done: `${map} is never picked again.`,
        tone: 'red',
        withReason: true,
      }
    case 'lift':
      return {
        title: 'Lift this map?',
        message: `${map} can be picked automatically again.`,
        confirm: 'Lift',
        done: `${map} can be picked again.`,
        tone: 'accent',
        withReason: false,
      }
  }
}
