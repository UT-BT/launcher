import { cn } from '@/lib/utils'
import { dailyMapCountdown } from '@/app/utils/dailyMap'
import { useServerClock } from './useServerClock'

interface DailyMapCountdownProps {
    until: string
    clockOffsetMs: number
    className?: string
}

export function DailyMapCountdown({ until, clockOffsetMs, className }: DailyMapCountdownProps) {
    const left = dailyMapCountdown(until, useServerClock(clockOffsetMs))
    return <time role="timer" dateTime={until} className={cn('tabular-nums', className)}>{left ?? 'a moment'}</time>
}
