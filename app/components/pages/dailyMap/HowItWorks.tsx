import { ChevronDown } from 'lucide-react'
import type { DailyMapDay } from '@/app/utils/dailyMapApi'
import { formatZoned, useDisplayTimezone } from '@/app/utils/timezone'
import { howItWorks } from './todayView'

export function HowItWorks({ day, startsAt }: { day: DailyMapDay | null; startsAt: string }) {
    const startTime = formatZoned(Date.parse(startsAt), useDisplayTimezone(), { hour: 'numeric', minute: '2-digit' })
    return (
        <details className="group shrink-0 rounded-xl border border-hairline/5 bg-card/30 open:bg-card/50">
            <summary className="flex min-h-9 touch:min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                How the Map of the Day works
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="grid gap-4 px-4 pb-4 pt-2 sm:grid-cols-2 xl:grid-cols-4">
                {howItWorks(day, startTime).map(({ icon: Icon, title, text }) => (
                    <li key={title} className="flex gap-3">
                        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-500/15 text-accent-300">
                            <Icon className="size-4" />
                        </span>
                        <div className="text-sm">
                            <p className="font-semibold text-foreground">{title}</p>
                            <p className="mt-0.5 text-muted-foreground">{text}</p>
                        </div>
                    </li>
                ))}
            </ul>
        </details>
    )
}
