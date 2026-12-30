import { cn } from '@/lib/utils'
import { CHIP_SHAPE } from '@/app/components/shared/chipStyles'
import type { DailyMapRow } from '@/app/utils/dailyMapApi'

export function UnverifiedMark({ row }: { row: Pick<DailyMapRow, 'place' | 'verified'> }) {
    if (row.verified || row.place !== 1) return null
    return <span className={cn('shrink-0', CHIP_SHAPE, 'border-amber-500/30 bg-amber-500/10 text-amber-300')}>Unverified</span>
}
