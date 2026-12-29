import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { DailyMapDay } from '@/app/utils/dailyMapApi'
import { CHIP_SHAPE } from '@/app/components/shared/chipStyles'

export function DayMarks({ day }: { day: DailyMapDay }) {
    return (
        <>
            {day.state === 'cancelled' && <Mark className="border-red-500/30 bg-red-500/10 text-red-300">Cancelled</Mark>}
            {day.is_new && <Mark className="border-accent-500/30 bg-accent-500/20 text-accent-300">New map</Mark>}
            {day.hard && <Mark className="border-amber-500/30 bg-amber-500/10 text-amber-300">Hard day</Mark>}
        </>
    )
}

function Mark({ className, children }: { className: string; children: ReactNode }) {
    return <span className={cn('shrink-0', CHIP_SHAPE, className)}>{children}</span>
}
