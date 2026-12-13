import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const FRIEND_BUTTON =
    'inline-flex shrink-0 items-center justify-center gap-1.5 px-3 py-1 touch:min-h-11 touch:min-w-11 rounded-md text-xs font-medium border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'

export const FRIEND_BUTTON_ACCENT =
    'border-accent-500/30 bg-accent-500/10 text-accent-300 hover:bg-accent-500/25 hover:text-accent-100 hover:border-accent-500/50'

export const FRIEND_BUTTON_QUIET =
    'border-hairline/10 bg-hairline/5 text-muted-foreground hover:bg-hairline/10 hover:text-foreground hover:border-hairline/20'

export const FRIEND_BUTTON_DANGER =
    'border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/25 hover:text-red-200 hover:border-red-500/50'

export function RelationChip({ children, positive = false }: { children: ReactNode; positive?: boolean }) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center rounded-md border px-2 py-1 text-xs font-semibold',
                positive ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-hairline/10 bg-hairline/5 text-muted-foreground',
            )}
        >
            {children}
        </span>
    )
}
