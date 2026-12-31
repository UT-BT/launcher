import type { RushHeldTitle, RushTitle, RushTrophy, RushUser } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'

export interface PromptAward {
  id: string
  title: RushTitle
  period: string
  result: string | null
  passesOn: boolean
}

function awardId({ kind, period }: Pick<RushHeldTitle, 'kind' | 'period'>): string {
  return `${kind}:${period}`
}

function periodLabel(period: string): string {
  if (!period.includes('-')) return period
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${period}-01T00:00:00Z`)
  )
}

function resultLabel(trophy: RushTrophy | undefined): string | null {
  if (!trophy) return null
  return trophy.kind === 'rising' ? `+${formatRush(trophy.value)} Rush Rating` : `Rating ${formatRush(trophy.value)}`
}

export function awardsToAsk(
  { held_titles, trophies }: Pick<RushUser, 'held_titles' | 'trophies'>,
  asked: readonly string[]
): PromptAward[] {
  return held_titles
    .filter((held) => !held.selected && !asked.includes(awardId(held)))
    .sort((a, b) => b.title.rarity - a.title.rarity)
    .map((held) => ({
      id: awardId(held),
      title: held.title,
      period: periodLabel(held.period),
      result: resultLabel(trophies.find((trophy) => awardId(trophy) === awardId(held))),
      passesOn: held.kind !== 'year',
    }))
}

export function readAskedAwards(stored: unknown): string[] {
  return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []
}

export function answeredAwards(asked: readonly string[], awards: readonly PromptAward[]): string[] {
  return [...new Set([...asked, ...awards.map((award) => award.id)])]
}
