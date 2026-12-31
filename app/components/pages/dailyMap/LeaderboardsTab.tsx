import { useMemo, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DailyMapBoard } from '@/app/utils/dailyMapApi'
import { formatRushPeriod } from '@/app/components/pages/playerDetail/rushResults'
import type { DailyMapTabProps } from './DailyMapPage.types'
import { MissingPlace } from './MissingPlace'
import { FIRST_MONTH, isMonth, monthSteps, type MonthStep } from './monthView'
import { PlaceLink } from './PlaceLink'
import { boardLayout } from './rankingLayouts'
import { RankingPanel } from './RankingPanel'
import { fetchBoardRanking } from './rankings'
import { BOARD_TABS, boardParams } from './tabs'
import { useDailyMapList } from './useDailyMapList'
import { useMissingPlace } from './useMissingPlace'

const EMPTY: Record<DailyMapBoard, string> = {
    streak: 'Nobody has a streak right now.',
    month: 'Nobody has capped a map in this month.',
    total: 'Nobody has capped a Map of the Day yet.',
}

interface LeaderboardsTabProps extends DailyMapTabProps {
    board: DailyMapBoard
    month: string | undefined
    runningMonth: string | null
}

export function LeaderboardsTab({ board, month, runningMonth, ...props }: LeaderboardsTabProps) {
    return (
        <>
            <nav aria-label="Leaderboards" className="flex flex-wrap gap-2 shrink-0">
                {BOARD_TABS.map(({ id, label }) => (
                    <PlaceLink
                        key={id}
                        params={boardParams(id)}
                        current={board === id}
                        className={cn(
                            'inline-flex items-center px-3 py-1.5 touch:min-h-11 rounded-lg text-sm font-medium border transition-colors cursor-pointer',
                            board === id
                                ? 'bg-accent-500/20 border-accent-500/50 text-accent-300'
                                : 'bg-card/50 border-hairline/10 text-muted-foreground hover:text-foreground hover:border-hairline/20',
                        )}
                    >
                        {label}
                    </PlaceLink>
                ))}
            </nav>
            {month !== undefined && !isMonth(month)
                ? <MissingMonth />
                : <Board key={`${board} ${month}`} board={board} month={month} runningMonth={runningMonth} {...props} />}
        </>
    )
}

function Board({ board, month, runningMonth, ...props }: LeaderboardsTabProps) {
    const list = useDailyMapList(props, 'board')
    const listId = `${board} ${month ?? ''}`
    const fetchBoard = useMemo(() => fetchBoardRanking(board, month), [board, month])
    const { missing, fetchRanking } = useMissingPlace(fetchBoard, listId, props.refreshCount)
    const layout = useMemo(() => boardLayout(board), [board])
    const answered = list.cache.listId === listId ? list.cache.about : null
    const shownMonth = month ?? answered ?? runningMonth

    if (missing) return <MissingMonth />

    return (
        <>
            {board === 'month' && shownMonth && <MonthStepper month={shownMonth < FIRST_MONTH ? FIRST_MONTH : shownMonth} running={runningMonth} />}
            <RankingPanel listId={listId} list={list} fetchRanking={fetchRanking} layout={layout} emptyMessage={EMPTY[board]} />
        </>
    )
}

function MonthStepper({ month, running }: { month: string; running: string | null }) {
    const { earlier, later } = monthSteps(month, running)
    return (
        <div role="group" aria-label="Choose a month" className="flex shrink-0 items-center gap-2">
            <MonthStepLink step={earlier} label="Earlier month"><ChevronLeft className="size-5" aria-hidden /></MonthStepLink>
            <h2 aria-live="polite" className="min-w-48 text-center text-lg font-semibold text-foreground">{formatRushPeriod(month)}</h2>
            <MonthStepLink step={later} label="Later month"><ChevronRight className="size-5" aria-hidden /></MonthStepLink>
        </div>
    )
}

function MonthStepLink({ step, label, children }: { step: MonthStep | null; label: string; children: ReactNode }) {
    return (
        <PlaceLink
            params={boardParams('month', step?.month)}
            disabled={!step}
            className={cn(
                'inline-flex size-9 touch:size-11 items-center justify-center rounded-lg border border-hairline/10 bg-card/50 text-muted-foreground transition-colors',
                step ? 'cursor-pointer hover:border-hairline/20 hover:text-foreground' : 'opacity-40',
            )}
        >
            {children}
            <span className="sr-only">{label}</span>
        </PlaceLink>
    )
}

function MissingMonth() {
    return <MissingPlace linkText="Go to this month" linkParams={boardParams('month')}>There is no leaderboard for this month.</MissingPlace>
}
