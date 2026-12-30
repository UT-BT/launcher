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

export function winnerText({ day, winner }: DailyMapPastDay): string | null {
    return winner || day.state === 'cancelled' ? null : 'Nobody did this map.'
}

export function ownResult(me: DailyMapPastDay['me']): string | null {
    if (!me) return null
    if (me.place !== null) return `You: #${me.place.toLocaleString('en-US')}`
    return me.done ? 'You: done' : 'You: not done'
}
