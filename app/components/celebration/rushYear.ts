import type { RushHolder, RushKind, RushWinners } from '@/app/utils/api'
import { RUSH_KIND_LABELS } from '@/app/utils/rush'

const CELEBRATED_MS = 14 * 24 * 60 * 60 * 1000
const MONTHLY_KINDS = ['month', 'rising'] as const

export interface MonthlyTitlesWon {
  kind: RushKind
  title: string
  months: string[]
}

export interface RushYearResult {
  id: string
  year: string
  winner: RushHolder
  monthlyTitles: MonthlyTitlesWon[]
}

function monthName(key: string): string {
  return new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' })
}

function monthlyTitlesWon(periods: RushWinners['periods'], year: string, userId: string): MonthlyTitlesWon[] {
  const months = periods
    .filter(({ key, kind }) => kind === 'month' && key.startsWith(`${year}-`))
    .sort((a, b) => a.key.localeCompare(b.key))
  return MONTHLY_KINDS.map((kind) => ({
    kind,
    title: RUSH_KIND_LABELS[kind],
    months: months
      .filter(({ winners }) => winners.some((winner) => winner.kind === kind && winner.user_id === userId))
      .map(({ key }) => monthName(key)),
  })).filter(({ months }) => months.length > 0)
}

export function rushYearToCelebrate(
  { holders, periods }: Pick<RushWinners, 'holders' | 'periods'>,
  now: number
): RushYearResult | null {
  const winner = holders.find(({ kind }) => kind === 'year')
  if (!winner) return null
  const sinceAward = now - Date.parse(winner.awarded_at)
  if (!(sinceAward >= 0 && sinceAward < CELEBRATED_MS)) return null
  return {
    id: `rush-${winner.period}`,
    year: winner.period,
    winner,
    monthlyTitles: monthlyTitlesWon(periods, winner.period, winner.user_id),
  }
}
