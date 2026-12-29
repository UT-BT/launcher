import { ChevronDown, ChevronUp, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RushHolder } from '@/app/utils/api'
import { RANK_CHANGE_DAYS, RUSH_KIND_LABELS } from '@/app/utils/rush'
import { Tooltip } from '@/app/components/ui/tooltip'
import { KIND_LOOKS } from './kindLook'

export function RankChange({ change, className }: { change: number | null; className?: string }) {
    if (change === null) {
        return <span className={cn('text-[11px] font-bold uppercase tracking-wider text-accent-300', className)}>New</span>
    }
    if (change === 0) {
        return (
            <span className={cn('inline-flex items-center text-muted-foreground/60', className)}>
                <Minus className="size-3.5" aria-hidden />
                <span className="sr-only">Same place</span>
            </span>
        )
    }
    const up = change > 0
    const Arrow = up ? ChevronUp : ChevronDown
    return (
        <span className={cn('inline-flex items-center gap-0.5 font-mono text-xs font-bold tabular-nums', up ? 'text-emerald-300' : 'text-red-300', className)}>
            <Arrow className="size-3.5" strokeWidth={3} aria-hidden />
            <span className="sr-only">{up ? 'Up' : 'Down'} </span>
            {Math.abs(change)}
        </span>
    )
}

export function RankChangeInDays({ change }: { change: number | null }) {
    return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
            <RankChange change={change} />
            in {RANK_CHANGE_DAYS} days
        </span>
    )
}

export function HeldTitles({ userId, holders }: { userId: string; holders: readonly RushHolder[] }) {
    const held = holders.filter(holder => holder.user_id === userId)
    if (held.length === 0) return null
    return (
        <span className="inline-flex shrink-0 items-center gap-1">
            {held.map(({ kind }) => {
                const { icon: Icon, badge } = KIND_LOOKS[kind]
                return (
                    <Tooltip key={kind} content={RUSH_KIND_LABELS[kind]}>
                        <span role="img" aria-label={RUSH_KIND_LABELS[kind]} className={cn('grid size-6 place-items-center rounded-full', badge)}>
                            <Icon className="size-3.5" aria-hidden />
                        </span>
                    </Tooltip>
                )
            })}
        </span>
    )
}

export function MapPips({ counted, of, className }: { counted: number; of: number; className?: string }) {
    return (
        <span className={cn('inline-flex items-center gap-2', className)}>
            <span aria-hidden className="flex gap-[3px]">
                {Array.from({ length: of }, (_, index) => (
                    <span key={index} className={cn('h-3 w-1 rounded-full', index < counted ? 'bg-accent-400' : 'bg-hairline/10')} />
                ))}
            </span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">{counted}/{of}</span>
        </span>
    )
}

export function ShareBar({ share, className }: { share: number; className?: string }) {
    return (
        <span aria-hidden className="block h-1 w-full overflow-hidden rounded-full bg-hairline/8">
            <span className={cn('block h-full rounded-full bg-accent-400', className)} style={{ width: `${Math.max(2, Math.min(100, share * 100))}%` }} />
        </span>
    )
}
