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

export function howItWorks(day: DailyMapDay | null, startTime: string): Rule[] {
    const goal = 'Everyone who caps the map counts towards it.'
    return [
        { icon: CalendarClock, title: 'One map a day', text: `A new map starts every day at ${startTime} your local time. Everyone starts from zero, and only times set on that day count. The fastest verified time wins.` },
        { icon: CircleCheck, title: 'Capped', text: 'Cap the map on a certified server before the next day.' },
        { icon: Flame, title: 'Streak', text: 'Every 7 maps you cap earn a freeze, which covers one missed day. Missing a hard day never breaks a streak.' },
        {
            icon: Users,
            title: 'Shared goal',
            text: day?.points
                ? `${goal} Each map you cap adds points to your monthly Rush rating, twice as many once the goal is reached, up to 100 a month.`
                : goal,
        },
    ]
}
