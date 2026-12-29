import { cn } from '@/lib/utils'
import { CHIP_SHAPE } from '@/app/components/shared/chipStyles'

export function UnverifiedMark() {
    return <span className={cn('shrink-0', CHIP_SHAPE, 'border-amber-500/30 bg-amber-500/10 text-amber-300')}>Unverified</span>
}
