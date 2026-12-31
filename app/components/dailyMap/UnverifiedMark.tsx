import { cn } from '@/lib/utils'
import { CHIP_SHAPE } from '@/app/components/shared/chipStyles'
import type { DailyMapRow } from '@/app/utils/dailyMapApi'

interface UnverifiedMarkProps {
    row: Pick<DailyMapRow, 'place' | 'verified' | 'cap_time_seconds'>
    winningSeconds?: number
}

export function UnverifiedMark({ row, winningSeconds = 0 }: UnverifiedMarkProps) {
    const missedTheWin = row.place === 1 || row.cap_time_seconds <= winningSeconds
    if (row.verified || !missedTheWin) return null
    return <span className={cn('shrink-0', CHIP_SHAPE, 'border-amber-500/30 bg-amber-500/10 text-amber-300')}>Unverified</span>
}
