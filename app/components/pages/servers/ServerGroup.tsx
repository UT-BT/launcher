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

export function SyncedGroupCounts({ text }: { text: string }) {
    return (
        <span className="whitespace-nowrap text-xs text-muted-foreground" data-group-counts>
            {text}
        </span>
    )
}

export function SyncedGroupHeader({ group }: { group: SyncedGroup }) {
    const counts = syncedGroupCounts(group)
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1" data-sync-group-header>
            <SyncedGroupTitle />
            <SyncedGroupCounts text={counts.servers} />
            <SyncedGroupCounts text={counts.playing} />
        </div>
    )
}
