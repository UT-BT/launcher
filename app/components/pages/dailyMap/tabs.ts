import type { NavParams } from '@/app/components/navigation/NavigationContext'
import type { DailyMapBoard } from '@/app/utils/dailyMapApi'

export const DAILY_MAP_TABS = [
    { id: 'today', label: 'Today' },
    { id: 'leaderboards', label: 'Leaderboards' },
    { id: 'past', label: 'Past Maps' },
] as const

export const BOARD_TABS: readonly { id: DailyMapBoard; label: string }[] = [
    { id: 'streak', label: 'Current streak' },
    { id: 'month', label: 'This month' },
    { id: 'total', label: 'All time' },
]

export type DailyMapTab = (typeof DAILY_MAP_TABS)[number]['id']

export function tabFor(param: string | undefined): DailyMapTab {
    return DAILY_MAP_TABS.find(tab => tab.id === param)?.id ?? 'today'
}

export function boardFor(param: string | undefined): DailyMapBoard {
    return BOARD_TABS.find(board => board.id === param)?.id ?? 'streak'
}

export function tabParams(tab: DailyMapTab): NavParams {
    return tab === 'today' ? {} : { dailyTab: tab }
}

export function boardParams(board: DailyMapBoard, month?: string): NavParams {
    if (board === 'streak') return tabParams('leaderboards')
    return { ...tabParams('leaderboards'), dailyBoard: board, ...(month ? { dailyMonth: month } : {}) }
}

export function pastDayParams(day: string): NavParams {
    return { ...tabParams('past'), dailyDay: day }
}
