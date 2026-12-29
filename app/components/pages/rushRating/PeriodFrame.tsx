import { useCallback, useState, type ReactNode } from 'react'
import { CalendarX, ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RushPeriodKind } from '@/app/utils/api'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { NavLink } from '@/app/components/navigation/NavLink'
import { formatRushPeriod } from '@/app/components/pages/playerDetail/rushResults'
import { useDisplayTimezone } from '@/app/utils/timezone'
import { elapsedShare, timeLeft } from './raceClock'
import { ShareBar } from './RushMarks'
import { FIRST_PERIOD, isPeriodKey, periodStanding, periodSteps, requestedPeriodKey, shownPeriodKey, type PeriodStep, type RankedPeriod } from './periodView'
import { rushTabParams } from './tabs'

interface PeriodFrameProps {
    kind: RushPeriodKind
    period: string | undefined
    answered: RankedPeriod | null
    refreshCount: number
    children: (requestedKey: string, onMissing: () => void) => ReactNode
}

export function PeriodFrame({ kind, period, answered, refreshCount, children }: PeriodFrameProps) {
    const requestedKey = requestedPeriodKey(kind, period)
    const request = `${requestedKey} ${refreshCount}`
    const [missingRequest, setMissingRequest] = useState<string | null>(null)
    const reportMissing = useCallback(() => setMissingRequest(request), [request])

    const unknown = period !== undefined && !isPeriodKey(kind, period)
    if (unknown || missingRequest === request) return <MissingPeriod kind={kind} linked={period !== undefined} />

    const shownKey = shownPeriodKey(kind, period, answered?.key, Date.now())
    const { earlier, later } = periodSteps(kind, shownKey, Date.now())

    return (
        <>
            <div className="flex shrink-0 flex-col gap-4 rounded-2xl border border-hairline/10 bg-card/40 rush-wash-across rush-tone-period p-4 sm:flex-row sm:items-center sm:gap-5 sm:px-6">
                <div role="group" aria-label={`Choose a ${kind}`} className="flex items-center justify-between gap-2 sm:justify-start">
                    <PeriodStepLink kind={kind} step={earlier}>
                        <ChevronLeft className="size-5" aria-hidden />
                        <span className="sr-only">Earlier {kind}</span>
                    </PeriodStepLink>
                    <h2 aria-live="polite" className="min-w-48 text-center font-pickban text-3xl font-black uppercase italic leading-none text-foreground">{formatRushPeriod(shownKey)}</h2>
                    <PeriodStepLink kind={kind} step={later}>
                        <ChevronRight className="size-5" aria-hidden />
                        <span className="sr-only">Later {kind}</span>
                    </PeriodStepLink>
                </div>
                {answered && <PeriodClock period={answered} />}
            </div>
            {children(requestedKey, reportMissing)}
        </>
    )
}

function PeriodClock({ period }: { period: RankedPeriod }) {
    const standing = periodStanding(period, useDisplayTimezone())
    const now = Date.now()
    const left = timeLeft(period.endsAt, now)
    if (standing.state !== 'open' || !left) return null
    return (
        <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-foreground">
                    <Clock className="size-4 text-accent-300" aria-hidden />
                    {left} left
                </span>
                <span className="text-xs text-muted-foreground">Ends {standing.endsAt}</span>
            </div>
            <ShareBar share={elapsedShare(period.startsAt, period.endsAt, now)} />
        </div>
    )
}

function PeriodStepLink({ kind, step, children }: { kind: RushPeriodKind; step: PeriodStep | null; children: ReactNode }) {
    const { navigate } = useNavigation()
    const params = rushTabParams(kind, step?.period)
    return (
        <NavLink
            view="rush-rating"
            params={params}
            onActivate={() => navigate('rush-rating', params)}
            disabled={!step}
            className={cn(
                'inline-flex size-9 touch:size-11 items-center justify-center rounded-lg border border-hairline/10 bg-card/50 text-muted-foreground transition-colors',
                step ? 'cursor-pointer hover:border-hairline/20 hover:text-foreground' : 'opacity-40',
            )}
        >
            {children}
        </NavLink>
    )
}

function MissingPeriod({ kind, linked }: { kind: RushPeriodKind; linked: boolean }) {
    const { navigate } = useNavigation()
    return (
        <div role="alert" className="flex flex-col items-center justify-center gap-3 py-24 text-center">
            <CalendarX className="size-10 text-muted-foreground/30" aria-hidden />
            <p className="font-medium text-muted-foreground">There is no ranking for this {kind}. The first one is {formatRushPeriod(FIRST_PERIOD[kind])}.</p>
            {linked && (
                <NavLink
                    view="rush-rating"
                    params={rushTabParams(kind)}
                    onActivate={() => navigate('rush-rating', rushTabParams(kind))}
                    className="inline-flex h-9 touch:h-11 items-center rounded-md border border-hairline/10 bg-card/50 px-4 text-sm font-medium text-foreground transition-colors hover:border-hairline/20 cursor-pointer"
                >
                    Go to this {kind}
                </NavLink>
            )}
        </div>
    )
}
