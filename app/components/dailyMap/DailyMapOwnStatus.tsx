import { cn } from '@/lib/utils'
import { CapTimeLink } from '@/app/components/shared/CapTimeLink'
import type { DailyMapDay, DailyMapViewer } from '@/app/utils/dailyMapApi'
import { ownStatus } from './dailyMapStatus'
import { UnverifiedMark } from './UnverifiedMark'

interface DailyMapOwnStatusProps {
    me: DailyMapViewer
    day: DailyMapDay
    className?: string
}

export function DailyMapOwnStatus({ me, day, className }: DailyMapOwnStatusProps) {
    const { label, note, facts } = ownStatus(me, day)
    return (
        <section aria-label="Your status" className={cn('rounded-xl border p-3 sm:px-4', me.done ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-hairline/10 bg-card/30', className)}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className={cn('font-bold', me.done ? 'text-emerald-300' : 'text-foreground')}>{label}</span>
                {me.row && (
                    <>
                        <span className="font-mono tabular-nums text-foreground">#{me.row.place.toLocaleString('en-US')}</span>
                        <CapTimeLink
                            capId={me.row.cap_id}
                            seconds={me.row.cap_time_seconds}
                            className="inline-flex items-center touch:min-h-11 font-mono tabular-nums text-foreground"
                        />
                        {!me.row.verified && <UnverifiedMark />}
                    </>
                )}
            </div>
            {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
            <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                {facts.map(fact => (
                    <div key={fact.label}>
                        <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                        <dd className="font-semibold tabular-nums text-foreground">{fact.value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}
