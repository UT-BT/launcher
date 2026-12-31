import type { DailyMapUser } from '@/app/utils/dailyMapApi'

export interface DailyMapStat {
    label: string
    value: string
}

function counted(count: number, unit: string): string {
    return `${count.toLocaleString('en-US')} ${unit}${count === 1 ? '' : 's'}`
}

export function dailyMapStats({ streak, done_total, wins }: DailyMapUser): DailyMapStat[] {
    if (done_total === 0) return []
    return [
        { label: 'Current streak', value: counted(streak.current, 'day') },
        { label: 'Longest streak', value: counted(streak.longest, 'day') },
        { label: 'Maps capped', value: done_total.toLocaleString('en-US') },
        { label: 'Wins', value: wins.toLocaleString('en-US') },
    ]
}

export function authoredDaysText({ authored_days }: DailyMapUser): string | null {
    return authored_days > 0 ? `Map of the Day ${counted(authored_days, 'time')}` : null
}
