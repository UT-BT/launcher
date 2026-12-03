import type { CSSProperties } from 'react'
import { useBroadcastFonts } from '@/app/components/broadcast/broadcastFonts'
import { cn } from '@/lib/utils'
import { rise as riseProps } from './motion'

export function DisplayNumber({ value, unit, rise, className }: { value: string; unit?: string; rise?: number; className?: string }) {
    useBroadcastFonts()
    return (
        <span className={cn('story-numrow', className)} {...(rise === undefined ? {} : riseProps(rise))}>
            <span className="story-display" style={{ '--chars': Math.max(3, value.length) } as CSSProperties}>{value}</span>
            {unit && <span className="story-unit">{unit}</span>}
        </span>
    )
}
