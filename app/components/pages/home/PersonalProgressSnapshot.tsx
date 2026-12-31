import { Activity, Flag, Gauge, type LucideIcon } from 'lucide-react'
import type { UserSummary } from '@/app/utils/api'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { progressGroups, type ProgressGroup, type ProgressGroupId, type ProgressStat } from './progressGroups'

const LOOKS: Record<ProgressGroupId, { icon: LucideIcon; badge: string }> = {
    rush: { icon: Gauge, badge: 'bg-amber-500/15 text-amber-300' },
    'cap-it-all': { icon: Flag, badge: 'bg-accent-500/15 text-accent-300' },
    activity: { icon: Activity, badge: 'bg-emerald-500/15 text-emerald-300' },
}
const GROUP_COUNT = Object.keys(LOOKS).length

export function PersonalProgressSnapshot({ summary }: { summary: UserSummary | null }) {
    return (
        <div className="@container flex flex-1 flex-col">
            <div className="grid flex-1 auto-rows-fr gap-2">
                {summary
                    ? progressGroups(summary).map(group => <Group key={group.id} group={group} />)
                    : Array.from({ length: GROUP_COUNT }, (_, index) => (
                        <div key={index} className="min-h-24 animate-pulse rounded-xl bg-hairline/5 motion-reduce:animate-none @md:min-h-16" />
                    ))}
            </div>
        </div>
    )
}

function Group({ group }: { group: ProgressGroup }) {
    const { navigate } = useNavigation()
    const { id, title, view, stats } = group
    const { icon: Icon, badge } = LOOKS[id]
    return (
        <section
            aria-label={title}
            className="grid grid-cols-3 items-center gap-x-2 gap-y-2 rounded-xl border border-hairline/5 bg-card/30 px-3 py-2.5 @md:grid-cols-[8.5rem_repeat(3,minmax(0,1fr))]"
        >
            <h3 className="col-span-full flex min-w-0 items-center gap-2.5 text-sm font-semibold text-foreground @md:col-span-1">
                <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-lg ${badge}`}>
                    <Icon className="size-4" />
                </span>
                {view ? (
                    <NavLink
                        view={view}
                        onActivate={() => navigate(view)}
                        className="inline-flex touch:min-h-11 min-w-0 cursor-pointer items-center text-left underline-offset-4 hover:underline"
                    >
                        {title}
                    </NavLink>
                ) : title}
            </h3>
            {stats.map(stat => <Stat key={stat.label} stat={stat} />)}
        </section>
    )
}

function Stat({ stat: { label, value, unavailable } }: { stat: ProgressStat }) {
    return (
        <dl className="min-w-0 text-center">
            <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
            <dd className="mt-1 truncate font-mono text-lg font-bold leading-tight tabular-nums text-foreground">
                <span
                    title={unavailable ? 'Currently unavailable. Refresh Home to try again.' : undefined}
                    aria-label={unavailable ? 'Currently unavailable' : undefined}
                >
                    {value}
                </span>
            </dd>
        </dl>
    )
}
