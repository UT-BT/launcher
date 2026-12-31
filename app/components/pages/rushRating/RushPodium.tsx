import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { RushHolder } from '@/app/utils/api'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { PLACE_LOOKS } from './kindLook'
import { HeldTitles } from './RushMarks'
import type { RushRankedRow } from './RushRankingTable'

export const PODIUM_PLACES = 3

export interface PodiumFace {
    value: string
    unit: string
    detail: ReactNode
}

interface RushPodiumProps<Row> {
    label: string
    rows: readonly Row[]
    face: (row: Row) => PodiumFace
    viewerId: string | null
    holders?: readonly RushHolder[]
    compact?: boolean
}

const STEP: Record<number, string> = {
    1: 'col-span-2 @xl:col-span-1 @xl:order-2',
    2: '@xl:order-1',
    3: '@xl:order-3',
}

const COMPACT_STEP: typeof STEP = {
    1: 'col-span-2 @md:col-span-1 @md:order-2',
    2: '@md:order-1',
    3: '@md:order-3',
}

export function RushPodium<Row extends RushRankedRow>({ label, rows, face, viewerId, holders = [], compact = false }: RushPodiumProps<Row>) {
    const reservesTitles = holders.some(holder => rows.some(row => row.user_id === holder.user_id))
    return (
        <div className="@container shrink-0">
            <ol aria-label={label} className={cn('grid grid-cols-2 items-end gap-3', compact ? '@md:grid-cols-3' : '@xl:grid-cols-3')}>
                {rows.map(row => (
                    <li key={row.user_id} className={cn('min-w-0', (compact ? COMPACT_STEP : STEP)[row.rank])}>
                        <PodiumStep row={row} face={face(row)} reservesTitles={reservesTitles} own={row.user_id === viewerId} holders={holders} compact={compact} />
                    </li>
                ))}
            </ol>
        </div>
    )
}

interface PodiumStepProps {
    row: RushRankedRow
    face: PodiumFace
    reservesTitles: boolean
    own: boolean
    holders: readonly RushHolder[]
    compact: boolean
}

function PodiumStep({ row, face, reservesTitles, own, holders, compact }: PodiumStepProps) {
    const look = PLACE_LOOKS[row.rank]
    const first = row.rank === 1
    const avatarPx = compact ? (first ? 72 : 56) : first ? 96 : 72
    return (
        <article className={cn(
            'relative isolate flex flex-col items-center overflow-hidden rounded-2xl border bg-card/40 rush-wash-down px-3 text-center',
            look.border,
            look.wash,
            first ? (compact ? 'pb-5 pt-5' : 'pb-6 pt-6') : compact ? 'pb-4 pt-4' : 'pb-5 pt-5',
        )}>
            <span aria-hidden className={cn(
                'pointer-events-none absolute -top-3 left-3 -z-10 font-pickban font-black italic leading-none opacity-15',
                look.text,
                compact ? 'rush-numeral-compact' : first ? 'rush-numeral-first' : 'rush-numeral',
            )}>
                {row.rank}
            </span>
            <span className="sr-only">Place {row.rank}</span>

            <span className={cn('flex rounded-full p-1', look.ring)}>
                <PlayerInfo userId={row.user_id} alias={row.alias} size="xl" presentation="avatar" avatarPx={avatarPx} className="rounded-full bg-background" />
            </span>

            <div className={cn('mt-3 flex max-w-full flex-col items-center gap-1.5', reservesTitles ? 'min-h-18' : 'min-h-11')}>
                <PlayerInfo
                    userId={row.user_id}
                    alias={row.alias}
                    title={row.active_title}
                    size={first ? 'lg' : 'md'}
                    layout="vertical"
                    presentation="name"
                    highlight={own}
                    showYouBadge={own}
                    className="max-w-full"
                />
                <HeldTitles userId={row.user_id} holders={holders} />
            </div>

            <div className={cn('mt-3 font-pickban font-black italic leading-none tabular-nums', look.text, compact ? (first ? 'text-4xl' : 'text-3xl') : first ? 'text-5xl' : 'text-4xl')}>
                {face.value}
            </div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{face.unit}</div>
            <div className="mt-3 flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">{face.detail}</div>
        </article>
    )
}

export function PodiumSkeleton({ compact = false }: { compact?: boolean }) {
    return (
        <div aria-hidden className="@container shrink-0">
            <div className={cn('grid grid-cols-2 items-end gap-3', compact ? '@md:grid-cols-3' : '@xl:grid-cols-3')}>
                {[1, 2, 3].map(place => (
                    <div key={place} className={cn('animate-pulse rounded-2xl bg-hairline/5', (compact ? COMPACT_STEP : STEP)[place], compact ? (place === 1 ? 'rush-skeleton-compact-first' : 'rush-skeleton-compact') : place === 1 ? 'rush-skeleton-first' : 'rush-skeleton')} />
                ))}
            </div>
        </div>
    )
}
