import type { DailyMapDay, DailyMapGoal, DailyMapViewer } from '@/app/utils/dailyMapApi'

export interface OwnStatus {
    label: string
    note: string | null
    facts: { label: string; value: string }[]
}

export function counted(count: number, one: string): string {
    return `${count.toLocaleString('en-US')} ${one}${count === 1 ? '' : 's'}`
}

export function goalView({ target, players, reached }: DailyMapGoal): { text: string; percent: number } {
    if (reached) return { text: `Reached by ${counted(players, 'player')}`, percent: 100 }
    return { text: `${players} of ${counted(target, 'player')}`, percent: Math.min(100, Math.round((players / target) * 100)) }
}

function missedNote({ state, hard }: Pick<DailyMapDay, 'state' | 'hard'>): string | null {
    if (state === 'cancelled') return 'A cancelled day never breaks a streak.'
    return hard ? 'Missing a hard day never breaks a streak.' : null
}

export function ownStatus({ done, streak, month }: DailyMapViewer, day: Pick<DailyMapDay, 'state' | 'hard'>): OwnStatus {
    return {
        label: done ? 'Capped' : day.state === 'live' ? 'Not capped yet' : 'Not capped',
        note: done ? null : missedNote(day),
        facts: [
            { label: 'Streak', value: counted(streak.current, 'day') },
            { label: 'Longest streak', value: counted(streak.longest, 'day') },
            { label: 'Freezes', value: String(streak.freezes) },
            { label: 'Capped this month', value: String(month.done) },
            ...(month.bonus === null ? [] : [{ label: 'Rush bonus this month', value: counted(month.bonus, 'point') }]),
        ],
    }
}
