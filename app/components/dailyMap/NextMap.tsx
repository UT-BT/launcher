import type { ReactNode } from 'react'
import { formatZoned, useDisplayTimezone } from '@/app/utils/timezone'
import { DailyMapCountdown } from './DailyMapCountdown'

interface NextMapProps {
    startsAt: string
    clockOffsetMs: number
}

function NextStart({ startsAt, clockOffsetMs, stacked = false }: NextMapProps & { stacked?: boolean }) {
    const moment = formatZoned(Date.parse(startsAt), useDisplayTimezone(), { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    return (
        <>
            <DailyMapCountdown until={startsAt} clockOffsetMs={clockOffsetMs} className="text-lg font-bold text-foreground" />
            {' '}<span className={stacked ? 'block' : 'whitespace-nowrap'}>({moment})</span>
        </>
    )
}

export function NextMapLine({ live, ...next }: NextMapProps & { live: boolean }) {
    return live ? (
        <p className="text-sm text-muted-foreground">Next map in <NextStart {...next} /></p>
    ) : (
        <div role="status" className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            <p className="font-semibold text-foreground">This Map of the Day was cancelled.</p>
            <p>Times set before that still count.</p>
            <p>The next map comes in <NextStart {...next} stacked /></p>
        </div>
    )
}

export function NextMapCard({ first, children, ...next }: NextMapProps & { first: boolean; children?: ReactNode }) {
    return (
        <section aria-label="The next map" className="rounded-2xl border border-hairline/10 bg-card/40 px-4 py-16 text-center space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
                {first ? 'The first Map of the Day is on its way' : 'There is no Map of the Day right now'}
            </h2>
            <p className="text-muted-foreground">{first ? 'It starts in' : 'The next one starts in'} <NextStart {...next} /></p>
            {children}
        </section>
    )
}
