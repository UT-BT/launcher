import type { RushAwardedPeriod, RushKind, RushPeriodKind, RushPeriodState, RushPeriodWinner, RushProvisionalWinner, RushRace, RushWinners } from '@/app/utils/api'
import { formatRush, RUSH_KIND_LABELS } from '@/app/utils/rush'
import { formatZoned } from '@/app/utils/timezone'
import { formatRushGain } from '@/app/components/pages/playerDetail/rushResults'

export const FIRST_PERIOD: Record<RushPeriodKind, string> = { month: '2027-01', year: '2027' }
const FIRST_AWARD = Date.UTC(2027, 1, 2)
const KEY_SHAPE: Record<RushPeriodKind, RegExp> = { month: /^\d{4}-(0[1-9]|1[0-2])$/, year: /^\d{4}$/ }
const KINDS_OF: Record<RushPeriodKind, readonly RushKind[]> = { month: ['month', 'rising'], year: ['year'] }

export interface RankedPeriod {
    key: string
    state: RushPeriodState
    startsAt: string
    endsAt: string
    awardsAt: string
    winner: RushPeriodWinner | null
}

export type PeriodStanding =
    | { state: 'open'; endsAt: string }
    | { state: 'provisional'; winner: RushPeriodWinner | null; awardsAt: string }
    | { state: 'final'; winner: RushPeriodWinner | null }

export interface PeriodStep {
    period: string | undefined
}

export function rankedPeriod(
    { key, state, starts_at, ends_at, awards_at }: { key: string; state: RushPeriodState; starts_at: string; ends_at: string; awards_at: string },
    winner: RushPeriodWinner | null,
): RankedPeriod {
    return { key, state, startsAt: starts_at, endsAt: ends_at, awardsAt: awards_at, winner }
}

function momentLabel(instant: number, timezone: string): string {
    return formatZoned(instant, timezone, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })
}

export function periodStanding({ state, endsAt, awardsAt, winner }: RankedPeriod, timezone: string): PeriodStanding {
    if (state === 'open') return { state, endsAt: momentLabel(Date.parse(endsAt), timezone) }
    if (state === 'provisional') return { state, winner, awardsAt: momentLabel(Date.parse(awardsAt), timezone) }
    return { state, winner }
}

export function firstAwardTime(timezone: string): string {
    return momentLabel(FIRST_AWARD, timezone)
}

export function emptyPeriodMessage(race: RushRace, state: RushPeriodState): string {
    if (state === 'open') return race === 'rising' ? 'Nobody has gained rating yet.' : 'Nobody has a rating yet.'
    return race === 'rising' ? 'Nobody gained rating in this period.' : 'Nobody had a rating in this period.'
}

export function winnerOfPeriod({ periods, provisional }: Pick<RushWinners, 'periods' | 'provisional'>, key: string, kind: RushKind): RushPeriodWinner | null {
    const awarded = periods.find(period => period.key === key)
    if (awarded) return awarded.winners.find(winner => winner.kind === kind) ?? null
    return provisional.find(winner => winner.period === key && winner.kind === kind) ?? null
}

export function requestedPeriodKey(kind: RushPeriodKind, period: string | undefined): string {
    return period ?? `current-${kind}`
}

export function isPeriodKey(kind: RushPeriodKind, key: string): boolean {
    return KEY_SHAPE[kind].test(key) && key >= FIRST_PERIOD[kind]
}

export function likelyWinner(provisional: readonly RushProvisionalWinner[], kind: RushPeriodKind): RushProvisionalWinner | null {
    return provisional
        .filter(winner => winner.kind === kind && isPeriodKey(kind, winner.period))
        .sort((a, b) => b.period.localeCompare(a.period))[0] ?? null
}

function periodKeyAt(kind: RushPeriodKind, instant: number): string {
    return new Date(instant).toISOString().slice(0, kind === 'month' ? 7 : 4)
}

function runningPeriodKey(kind: RushPeriodKind, now: number): string {
    const key = periodKeyAt(kind, now)
    return key > FIRST_PERIOD[kind] ? key : FIRST_PERIOD[kind]
}

export function isRunningPeriod(kind: RushPeriodKind, requested: string | undefined, now: number): boolean {
    return requested === undefined || requested === runningPeriodKey(kind, now)
}

export function shownPeriodKey(kind: RushPeriodKind, requested: string | undefined, answered: string | undefined, now: number): string {
    return requested ?? answered ?? runningPeriodKey(kind, now)
}

function movedPeriodKey(kind: RushPeriodKind, key: string, by: number): string {
    const [year, month = 1] = key.split('-').map(Number)
    return periodKeyAt(kind, kind === 'month' ? Date.UTC(year, month - 1 + by) : Date.UTC(year + by, 0))
}

export function periodSteps(kind: RushPeriodKind, key: string, now: number): { earlier: PeriodStep | null; later: PeriodStep | null } {
    const running = runningPeriodKey(kind, now)
    const later = movedPeriodKey(kind, key, 1)
    return {
        earlier: key > FIRST_PERIOD[kind] ? { period: movedPeriodKey(kind, key, -1) } : null,
        later: key < running ? { period: later === running ? undefined : later } : null,
    }
}

export function raceResult(kind: RushKind, value: number): { value: string; unit: string } {
    return kind === 'rising' ? { value: formatRushGain(value), unit: 'Rating gained' } : { value: formatRush(value), unit: 'Rating' }
}

export function awardedWinners({ kind, winners }: Pick<RushAwardedPeriod, 'kind' | 'winners'>): { kind: RushKind; title: string; winner: RushPeriodWinner | undefined }[] {
    return KINDS_OF[kind].map(title => ({
        kind: title,
        title: RUSH_KIND_LABELS[title],
        winner: winners.find(winner => winner.kind === title),
    }))
}
