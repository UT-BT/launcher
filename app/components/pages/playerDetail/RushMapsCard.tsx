import { useCallback, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fetchRushUserMaps, type RushUserMap, type RushUserMaps } from '@/app/utils/api'
import { useAsync } from '@/app/hooks/useAsync'
import { useNavState } from '@/app/components/navigation/useNavState'
import { displayMapName } from '@/app/utils/format'
import { formatRush } from '@/app/utils/rush'
import { CapTimeLink } from '@/app/components/shared/CapTimeLink'
import { MapNavLink } from '@/app/components/shared/MapNavLink'
import { MapThumbnail } from '@/app/components/shared/MapThumbnail'
import {
    DataTableShell, DataTableHeaderRow, DataTableHeaderCell,
    DataTableRow, DataTableCell, DataTableEmpty, DataTableSkeletonRow,
    type ResponsiveColumn,
} from '@/app/components/shared/DataTable'
import { PaginationBar } from '@/app/components/ui/pagination'
import { decayedPoints, formatAge, rushMapRows, type RushMapSort } from './rushMaps'

interface RushMapsCardProps {
    accessToken: string
    userId: string | number
    onMapSelect?: (mapName: string) => void
}

interface RushMapColumn {
    id: RushMapSort
    label: string
    width?: string
    priority?: number
    align?: 'right'
}

const PAGE_SIZE = 25
const SKELETON_ROWS = 5

const COLUMNS: RushMapColumn[] = [
    { id: 'map', label: 'Map' },
    { id: 'place', label: 'Place', width: '6rem', priority: 60, align: 'right' },
    { id: 'time', label: 'Time', width: '6.5rem', align: 'right' },
    { id: 'age', label: 'Age', width: '6rem', priority: 40, align: 'right' },
    { id: 'points', label: 'Points', width: '8.5rem', align: 'right' },
]

function PointsValue({ map }: { map: RushUserMap }) {
    const { placePoints, current } = decayedPoints(map)
    return (
        <span className="text-sm font-mono tabular-nums whitespace-nowrap">
            {placePoints !== null && <span className="text-muted-foreground">{placePoints}, now </span>}
            <span className="font-bold text-foreground">{current}</span>
        </span>
    )
}

function placeText({ place, players }: RushUserMap): string {
    return `${formatRush(place)} of ${formatRush(players)}`
}

export function RushMapsCard({ accessToken, userId, onMapSelect }: RushMapsCardProps) {
    const [query, setQuery] = useNavState('rush.query', '')
    const [field, setField] = useNavState<RushMapSort>('rush.sortField', 'points')
    const [direction, setDirection] = useNavState<'asc' | 'desc'>('rush.sortDir', 'desc')
    const [page, setPage] = useNavState('rush.page', 1)
    const [pageSize, setPageSize] = useNavState('rush.pageSize', PAGE_SIZE)

    const { data, loading, error } = useAsync<RushUserMaps>(
        signal => fetchRushUserMaps(accessToken, userId, signal),
        [accessToken, userId],
        { errorMessage: 'Failed to load the maps that count.' },
    )

    const rows = useMemo(() => rushMapRows(data?.rows ?? [], { query, field, direction }), [data, query, field, direction])
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
    const currentPage = Math.min(page, totalPages)
    const visibleRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)

    const handleSort = (next: RushMapSort) => {
        if (next === field) {
            setDirection(direction === 'asc' ? 'desc' : 'asc')
        } else {
            setField(next)
            setDirection(next === 'points' ? 'desc' : 'asc')
        }
        setPage(1)
    }

    const [resolved, setResolved] = useState<Set<string> | null>(null)
    const handleResolve = useCallback((ids: Set<string>) => setResolved(ids), [])
    const visibleColumns = COLUMNS.filter(({ id }) => !resolved || resolved.has(id))

    const emptyMessage = error ?? (query.trim() ? 'No maps match that search.' : 'No maps count towards the rating yet.')

    const mapLink = (row: RushUserMap, className?: string) => (
        <MapNavLink mapName={row.map} onMapSelect={onMapSelect} className={className}>
            <span className="truncate text-sm font-semibold text-foreground">{displayMapName(row.map)}</span>
        </MapNavLink>
    )

    const timeLink = (row: RushUserMap, className?: string) => (
        <CapTimeLink
            capId={row.cap_id}
            seconds={row.cap_time_seconds}
            className={cn('text-sm font-mono tabular-nums font-bold text-blue-200', className)}
        />
    )

    const cell = (id: RushMapSort, row: RushUserMap): React.ReactNode => {
        switch (id) {
            case 'map':
                return (
                    <div className="flex items-center gap-2 min-w-0">
                        <MapThumbnail mapName={row.map} className="size-8 shrink-0" />
                        {mapLink(row, 'flex min-w-0 touch:h-11 touch:items-center')}
                    </div>
                )
            case 'place':
                return <span className="text-xs font-mono tabular-nums text-foreground">{placeText(row)}</span>
            case 'time':
                return timeLink(row, 'touch:inline-flex touch:h-11 touch:items-center')
            case 'age':
                return <span className="text-xs text-muted-foreground tabular-nums">{formatAge(row.age_days)}</span>
            case 'points':
                return <PointsValue map={row} />
        }
    }

    const responsiveColumns: ResponsiveColumn<RushUserMap>[] = COLUMNS.map(({ id, label, width, priority }) => ({
        id,
        label,
        width,
        priority,
        required: priority === undefined,
        tier: 'essential',
        sortKey: id,
        cell: row => cell(id, row),
    }))

    const face = (row: RushUserMap) => (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
            {mapLink(row, 'flex h-11 min-w-0 items-center')}
            {timeLink(row, 'flex h-11 items-center justify-end')}
            <span className="text-xs text-muted-foreground tabular-nums">{placeText(row)} · {formatAge(row.age_days)}</span>
            <span className="text-right"><PointsValue map={row} /></span>
        </div>
    )

    const cardPlaceholder = loading ? (
        Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <div key={index} className="p-3 border-b border-hairline/5 last:border-0 animate-pulse">
                <div className="h-14 rounded bg-hairline/5" />
            </div>
        ))
    ) : visibleRows.length === 0 ? (
        <div className="px-4 py-12 text-center text-sm text-muted-foreground">{emptyMessage}</div>
    ) : undefined

    return (
        <section aria-label="Maps that count" className="bg-card/30 border border-hairline/5 rounded-xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 gap-y-2 px-4 py-3 border-b border-hairline/5 flex-wrap">
                <h2 className="text-sm font-semibold text-foreground">Maps that count</h2>
                <div className="relative w-full sm:w-auto">
                    <Search className="size-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                        type="text"
                        value={query}
                        onChange={event => { setQuery(event.target.value); setPage(1) }}
                        placeholder="Search map…"
                        aria-label="Search map"
                        className="w-full sm:w-44 pl-7 pr-2 py-1 touch:h-11 bg-card/50 border border-hairline/10 rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent-500/50"
                    />
                </div>
            </div>

            <DataTableShell
                className="!flex-none !min-h-0 !overflow-visible !rounded-none !border-0"
                responsive={{
                    columns: responsiveColumns,
                    nameFloorRem: 11,
                    onResolve: handleResolve,
                    compactAriaLabel: 'Maps that count',
                    cards: {
                        rows: visibleRows,
                        rowKey: row => row.cap_id,
                        face,
                        onOpen: row => onMapSelect?.(row.map),
                        placeholder: cardPlaceholder,
                        sort: { key: field, direction, onSort: key => handleSort(key as RushMapSort) },
                    },
                }}
            >
                <DataTableHeaderRow>
                    {visibleColumns.map(({ id, label, width, align }) => (
                        <DataTableHeaderCell
                            key={id}
                            align={align}
                            width={width}
                            sortable
                            sortDirection={field === id ? direction : null}
                            onSort={() => handleSort(id)}
                        >
                            {label}
                        </DataTableHeaderCell>
                    ))}
                </DataTableHeaderRow>
                <tbody>
                    {loading ? (
                        Array.from({ length: SKELETON_ROWS }, (_, index) => (
                            <DataTableSkeletonRow key={index} columnCount={visibleColumns.length} />
                        ))
                    ) : visibleRows.length === 0 ? (
                        <DataTableEmpty colSpan={visibleColumns.length} message={emptyMessage} />
                    ) : (
                        visibleRows.map(row => (
                            <DataTableRow key={row.cap_id} className="cursor-pointer" onClick={() => onMapSelect?.(row.map)}>
                                {visibleColumns.map(({ id, align }) => (
                                    <DataTableCell key={id} align={align}>{cell(id, row)}</DataTableCell>
                                ))}
                            </DataTableRow>
                        ))
                    )}
                </tbody>
            </DataTableShell>

            {!loading && rows.length > 0 && (
                <div className="px-4 py-3 border-t border-hairline/5">
                    <PaginationBar
                        page={currentPage}
                        totalPages={totalPages}
                        pageSize={pageSize}
                        totalForCount={rows.length}
                        pageSizePreference={pageSize}
                        autoPageSize={PAGE_SIZE}
                        onPageChange={setPage}
                        onPageSizeChange={preference => { setPageSize(preference === 'auto' ? PAGE_SIZE : preference); setPage(1) }}
                    />
                </div>
            )}
        </section>
    )
}
