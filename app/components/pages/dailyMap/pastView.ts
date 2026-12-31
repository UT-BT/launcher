import { counted } from '@/app/components/dailyMap/dailyMapStatus'
import { dailyMapDayLabel } from '@/app/utils/dailyMap'
import type { DailyMapDay, DailyMapPastDay } from '@/app/utils/dailyMapApi'

const NO_DAY = dailyMapDayLabel(null)

export function isDay(day: string): boolean {
    return dailyMapDayLabel(day) !== NO_DAY
}

export function playersText({ goal }: Pick<DailyMapDay, 'goal'>): string {
    return counted(goal.players, 'player')
}

export function winnerText({ day, winner }: Pick<DailyMapPastDay, 'day' | 'winner'>): string | null {
    if (winner || day.state === 'cancelled') return null
    return day.goal.players > 0 ? 'No verified time yet.' : 'Nobody capped this map.'
}

export function ownResult({ day, me }: Pick<DailyMapPastDay, 'day' | 'me'>): string | null {
    if (!me || day.state === 'cancelled') return null
    return me.place === null ? 'You: not capped' : `You: #${me.place.toLocaleString('en-US')}`
}
