import type { NavParams } from '@/app/components/navigation/NavigationContext'

export const RUSH_TABS = [
    { id: 'overall', label: 'Overall' },
    { id: 'month', label: 'This Month' },
    { id: 'year', label: 'This Year' },
    { id: 'winners', label: 'Past Winners' },
] as const

export type RushTab = (typeof RUSH_TABS)[number]['id']

export function rushTabFor(param: string | undefined): RushTab {
    return RUSH_TABS.find(tab => tab.id === param)?.id ?? 'overall'
}

export function rushTabParams(tab: RushTab, period?: string): NavParams {
    if (tab === 'overall') return {}
    return period === undefined ? { rushTab: tab } : { rushTab: tab, rushPeriod: period }
}
