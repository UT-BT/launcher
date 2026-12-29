import type { DailyMapUser } from '@/app/utils/dailyMapApi'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { dailyMapStats } from './dailyMapStats'

export function DailyMapCard({ user }: { user: DailyMapUser | null }) {
    const { navigate } = useNavigation()
    const stats = user ? dailyMapStats(user) : []
    if (stats.length === 0) return null
    return (
        <section aria-label="Map of the Day" className="rounded-xl border border-hairline/5 bg-card/30 p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">
                <NavLink view="map-of-the-day" onActivate={() => navigate('map-of-the-day')} className="inline-flex touch:min-h-11 items-center underline-offset-4 hover:underline cursor-pointer">
                    Map of the Day
                </NavLink>
            </h2>
            <dl className="grid grid-cols-2 gap-2">
                {stats.map(({ label, value }) => (
                    <div key={label} className="min-w-0 rounded-lg border border-hairline/5 bg-hairline/[0.02] px-3 py-2">
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground">{value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}
