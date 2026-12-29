import { dailyMapDayLabel } from '@/app/utils/dailyMap'
import { fetchDailyMapMapDays, fetchDailyMapToday, type DailyMapMapDay, type DailyMapRow, type DailyMapToday } from '@/app/utils/dailyMapApi'

export interface DailyMapDayView {
    day: string
    label: string
    players: string
    today: boolean
    winner: DailyMapRow | null
}

export function runningDay({ state, day }: Pick<DailyMapToday, 'state' | 'day'>): string | null {
    return state === 'live' ? day?.day ?? null : null
}

export function startedDays(days: readonly DailyMapMapDay[], nextStartsAt: string | undefined): readonly DailyMapMapDay[] {
    if (!nextStartsAt) return days
    const nextDay = nextStartsAt.slice(0, 10)
    return days.filter(({ day }) => day < nextDay)
}

export function dailyMapDays(days: readonly DailyMapMapDay[], running: string | null): DailyMapDayView[] {
    return days.map(({ day, players, winner }) => {
        const today = day === running
        return {
            day,
            label: dailyMapDayLabel(day),
            players: `${players.toLocaleString('en-US')} ${players === 1 ? 'player' : 'players'}`,
            today,
            winner: today ? null : winner,
        }
    })
}

export async function loadDailyMapDays(accessToken: string, mapName: string, signal?: AbortSignal): Promise<DailyMapDayView[]> {
    const { days } = await fetchDailyMapMapDays(accessToken, mapName, signal)
    if (days.length === 0) return []
    const today = await fetchDailyMapToday(accessToken, signal).catch(() => null)
    return dailyMapDays(startedDays(days, today?.next_starts_at), today && runningDay(today))
}
