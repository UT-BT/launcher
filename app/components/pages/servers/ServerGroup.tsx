import { Link2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { syncedGroupCounts, type SyncedGroup } from '@/app/utils/server-utils'

export const SYNCED_GROUP = 'Synced group'

export function SyncIcon({ className }: { className?: string }) {
    return <Link2 aria-hidden className={cn('size-3.5 shrink-0 text-accent-300', className)} />
}

export function SyncedGroupTitle() {
    return (
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-bold text-foreground">
            <span className="inline-flex size-7 items-center justify-center rounded-md bg-accent-500/15">
                <SyncIcon />
            </span>
            {SYNCED_GROUP}
        </span>
    )
}

export function SyncedGroupCounts({ counts }: { counts: string[] }) {
    return (
        <ul className="flex flex-nowrap items-center gap-x-2 whitespace-nowrap text-xs text-muted-foreground" data-group-counts>
            {counts.map((count, index) => (
                <li key={count} className={cn('inline-flex items-center gap-2 whitespace-nowrap', index > 0 && "before:content-['·'] before:text-muted-foreground/50")}>
                    {count}
                </li>
            ))}
        </ul>
    )
}

export function syncedGroupCountParts(group: SyncedGroup): { servers: string; others: string[] } {
    const [servers, ...others] = syncedGroupCounts(group)
    return { servers, others }
}

export function SyncedGroupHeader({ group }: { group: SyncedGroup }) {
    const { servers, others } = syncedGroupCountParts(group)
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1" data-sync-group-header>
            <SyncedGroupTitle />
            <SyncedGroupCounts counts={[servers]} />
            <SyncedGroupCounts counts={others} />
        </div>
    )
}
