import type { DailyMapDay, DailyMapRow, DailyMapToday, DailyMapViewer } from '@/app/utils/dailyMapApi'
import { counted } from '@/app/components/dailyMap/dailyMapStatus'
import type { DailyMapTodayCache } from '@/app/components/dailyMap/useDailyMapToday'

export interface DailyMapCardView {
    day: DailyMapDay
    live: boolean
    top: DailyMapRow[]
    me: DailyMapViewer | null
    warning: string | null
}

function streakWarning({ done, streak }: DailyMapViewer): string | null {
    if (done || streak.current === 0 || streak.freezes > 0) return null
    return `Your streak of ${counted(streak.current, 'day')} ends unless you cap this map before the next one starts.`
}

export function dailyMapCard({ day, top, me }: DailyMapToday, dayOver: boolean): DailyMapCardView | null {
    if (!day) return null
    const live = day.state === 'live'
    return {
        day,
        live,
        top: top.slice(0, 3),
        me,
        warning: me && live && !day.hard && !dayOver ? streakWarning(me) : null,
    }
}

export function markReviewed(cache: DailyMapTodayCache): DailyMapTodayCache {
    const { today } = cache
    return today.me ? { ...cache, today: { ...today, me: { ...today.me, reviewed: true } } } : cache
}
