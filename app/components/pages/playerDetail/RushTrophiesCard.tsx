import { cn } from '@/lib/utils'
import type { RushTrophy } from '@/app/utils/api'
import { KIND_LOOKS } from '@/app/components/pages/rushRating/kindLook'
import { rushTrophies, type RushTrophyView } from './rushResults'

export function RushTrophiesCard({ trophies }: { trophies: RushTrophy[] }) {
    if (trophies.length === 0) return null
    return (
        <section aria-label="Trophies" className="@container space-y-3 rounded-xl border border-hairline/5 bg-card/30 p-4">
            <h2 className="text-sm font-semibold text-foreground">Trophies</h2>
            <ul className="grid gap-2 @2xl:grid-cols-2">
                {rushTrophies(trophies).map(trophy => <Trophy key={trophy.key} trophy={trophy} />)}
            </ul>
        </section>
    )
}

function Trophy({ trophy: { kind, title, period, label, value } }: { trophy: RushTrophyView }) {
    const { icon: Icon, text, badge, border } = KIND_LOOKS[kind]
    return (
        <li className={cn('flex min-w-0 items-center gap-3 rounded-lg border bg-hairline/[0.02] px-3 py-2', border)}>
            <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-lg', badge)}>
                <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
                <div className={cn('text-sm font-semibold', text)}>{title}</div>
                <div className="text-xs text-muted-foreground">{period}</div>
            </div>
            <div className="shrink-0 text-right leading-tight">
                <div className="font-mono text-sm font-bold tabular-nums text-foreground">{value}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
            </div>
        </li>
    )
}
