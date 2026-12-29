import type { LucideIcon } from 'lucide-react'
import { CalendarClock, CircleCheck, Flame, Users } from 'lucide-react'
import { dailyMapPointsText } from '@/app/utils/dailyMap'
import type { DailyMapDay, DailyMapToday, DailyMapViewer } from '@/app/utils/dailyMapApi'

export type TodayView =
    | { kind: 'first' }
    | { kind: 'gap' }
    | { kind: 'live' | 'cancelled'; day: DailyMapDay; points: string | null; me: DailyMapViewer | null }

export function todayView({ day, me, previous }: DailyMapToday): TodayView {
    if (!day) return { kind: previous ? 'gap' : 'first' }
    if (day.state === 'cancelled') return { kind: 'cancelled', day, points: null, me }
    return { kind: 'live', day, points: dailyMapPointsText(day.points), me }
}

export interface Rule {
    icon: LucideIcon
    title: string
    text: string
}

export function howItWorks(day: DailyMapDay | null): Rule[] {
    const goal = 'Everyone who is done counts towards it.'
    return [
        { icon: CalendarClock, title: 'One map a day', text: 'A new one starts every day at 19:00 Berlin time. Everyone starts from zero, and only times set that day count.' },
        { icon: CircleCheck, title: 'Done', text: 'Cap the map on a certified server before the next one starts. Any time will do.' },
        { icon: Flame, title: 'Streak', text: 'Every 7 days done earn a freeze, which covers one missed day. Missing a hard day never breaks a streak.' },
        {
            icon: Users,
            title: 'Shared goal',
            text: day?.points
                ? `${goal} Each day done adds points to your monthly Rush score, twice as many once the goal is reached, up to 100 a month.`
                : goal,
        },
    ]
}
