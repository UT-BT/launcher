import { Trophy } from 'lucide-react'
import type { RushTrophy } from '@/app/utils/api'
import { rushTrophies } from './rushResults'

export function RushTrophiesCard({ trophies }: { trophies: RushTrophy[] }) {
    if (trophies.length === 0) return null
    return (
        <section aria-label="Trophies" className="bg-card/30 border border-hairline/5 rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Trophies</h2>
            <ul className="space-y-2">
                {rushTrophies(trophies).map(({ key, title, period, label, value }) => (
                    <li key={key} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-hairline/[0.02] border border-hairline/5">
                        <Trophy className="size-4 shrink-0 text-yellow-300" aria-hidden />
                        <div className="min-w-0 flex-1 leading-tight">
                            <div className="text-sm font-semibold text-foreground">{title}</div>
                            <div className="text-xs text-muted-foreground">{period}</div>
                        </div>
                        <div className="shrink-0 text-right leading-tight">
                            <div className="text-sm font-mono tabular-nums font-bold text-foreground">{value}</div>
                            <div className="text-xs text-muted-foreground">{label}</div>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    )
}
