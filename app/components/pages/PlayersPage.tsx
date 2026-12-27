import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useRefreshCooldown } from '@/app/hooks/useRefreshCooldown'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import { useNavScrollRestore } from '@/app/components/navigation/useNavScrollRestore'
import { useAutoPageSize } from '@/app/hooks/useAutoPageSize'
import { Search, X, HelpCircle, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/app/components/ui/button'
import { Modal } from '@/app/components/ui/modal'
import { Tooltip } from '@/app/components/ui/tooltip'
import {
    UserProfile, PlayerListRow, PlayerSortField,
    fetchPlayers, fetchPlayersCount,
} from '@/app/utils/api'
import { PlayerInfo, openPlayer } from '@/app/components/shared/PlayerInfo'
import { Tutorial } from '@/app/components/shared/Tutorial'
import { useTutorialState } from '@/app/components/shared/useTutorialState'
import { buildSteps } from '@/app/components/pages/players/playersTutorialSteps'
import { PaginationBar } from '@/app/components/ui/pagination'
import { ColumnsMenu } from '@/app/components/shared/ColumnsMenu'
import {
    DataTableShell, DataTableHeaderRow, DataTableHeaderCell, DataTableRow,
    DataTableCell, DataTableEmpty, DataTableSkeletonRow, type SortDirection,
    type ColumnTier, type ResponsiveColumn,
} from '@/app/components/shared/DataTable'
import { formatAddedDate } from '@/app/utils/format'
import { ROLE_LABELS } from '@/app/utils/roles'
import { formatRush } from '@/app/utils/rush'

import championIcon from '@/app/assets/champion.webp'
import goldIcon from '@/app/assets/gold.webp'
import silverIcon from '@/app/assets/silver.webp'
import bronzeIcon from '@/app/assets/bronze.webp'
import worldRecordIcon from '@/app/assets/world_record.webp'

import type {
    PlayerColumnId,
    PlayersPageCaches,
    PlayersPageState,
} from './PlayersPage.types'

export type { PlayerColumnId, SortDir } from './PlayersPage.types'

const COLUMN_LABELS: Record<PlayerColumnId, string> = {
    rush_rank: 'Rush Rank',
    player: 'Player',
    role: 'Role',
    rush_rating: 'Rush Rating',
    world_records: 'World Records',
    champion_medals: 'Champion',
    gold_medals: 'Gold',
    silver_medals: 'Silver',
    bronze_medals: 'Bronze',
    registered_at: 'Member Since',
}

const COLUMN_WIDTH: Partial<Record<PlayerColumnId, string>> = {
    rush_rank: '7.5rem',
    role: '7rem',
    rush_rating: '8rem',
    world_records: '9rem',
    champion_medals: '7.5rem',
    gold_medals: '5.5rem',
    silver_medals: '5.5rem',
    bronze_medals: '5.5rem',
    registered_at: '9rem',
}

const REQUIRED_COLUMNS: ReadonlySet<PlayerColumnId> = new Set<PlayerColumnId>(['player'])

const COLUMN_PRIORITY: Partial<Record<PlayerColumnId, number>> = {
    rush_rating: 80,
    world_records: 70,
    role: 60,
    champion_medals: 50,
    gold_medals: 45,
    silver_medals: 44,
    bronze_medals: 43,
    registered_at: 30,
}

const COLUMN_TIER: Record<PlayerColumnId, ColumnTier> = {
    rush_rank: 'essential',
    player: 'essential',
    rush_rating: 'essential',
    world_records: 'essential',
    role: 'detail',
    champion_medals: 'detail',
    gold_medals: 'detail',
    silver_medals: 'detail',
    bronze_medals: 'detail',
    registered_at: 'detail',
}

const COLUMN_SORT_FIELD: Partial<Record<PlayerColumnId, PlayerSortField>> = {
    rush_rank: 'rush_rank',
    player: 'alias',
    rush_rating: 'rush_rating',
    world_records: 'world_records',
    champion_medals: 'champion_medals',
    gold_medals: 'gold_medals',
    silver_medals: 'silver_medals',
    bronze_medals: 'bronze_medals',
    registered_at: 'registered_at',
}

const ASC_FIRST_FIELDS: ReadonlySet<PlayerSortField> = new Set<PlayerSortField>(['rush_rank', 'alias'])

const MEDAL_ICON: Partial<Record<PlayerColumnId, string>> = {
    world_records: worldRecordIcon,
    champion_medals: championIcon,
    gold_medals: goldIcon,
    silver_medals: silverIcon,
    bronze_medals: bronzeIcon,
}

// Keep in sync with the table body's h-16 rows, including loading placeholders.
const TABLE_ROW_HEIGHT_PX = 64
const TABLE_CHROME_PX = 260
const AUTO_PAGE_SIZE_MIN_ROWS = 10
const AUTO_PAGE_SIZE_MAX_ROWS = 60
const AUTO_PAGE_SIZE_STEP = 5

function computePageSize(): number {
    if (typeof window === 'undefined') return 25
    const usable = Math.max(window.innerHeight - TABLE_CHROME_PX, TABLE_ROW_HEIGHT_PX * AUTO_PAGE_SIZE_MIN_ROWS)
    const rows = Math.floor(usable / TABLE_ROW_HEIGHT_PX)
    const stepped = Math.floor(rows / AUTO_PAGE_SIZE_STEP) * AUTO_PAGE_SIZE_STEP
    return Math.min(AUTO_PAGE_SIZE_MAX_ROWS, Math.max(AUTO_PAGE_SIZE_MIN_ROWS, stepped))
}

const SEARCH_DEBOUNCE_MS = 200

interface PlayersPageProps {
    userProfile?: UserProfile
    state: PlayersPageState
    onStateChange: (updater: (prev: PlayersPageState) => PlayersPageState) => void
    caches: PlayersPageCaches
    onCachesChange: (updater: (prev: PlayersPageCaches) => PlayersPageCaches) => void
}

export function PlayersPage({ userProfile, state, onStateChange, caches, onCachesChange }: PlayersPageProps) {
    const accessToken = userProfile?.accessToken ?? ''
    const selfId = userProfile?.id ?? undefined

    const autoPageSize = useAutoPageSize(computePageSize)
    const pageSize = state.pageSizePreference === 'auto' ? autoPageSize : state.pageSizePreference

    const [pageLoading, setPageLoading] = useState(caches.players.length === 0)
    const [error, setError] = useState<string | null>(null)

    const refreshCooldown = useRefreshCooldown()

    const [debouncedSearch, setDebouncedSearch] = useState(state.search.trim())
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(state.search.trim()), SEARCH_DEBOUNCE_MS)
        return () => clearTimeout(t)
    }, [state.search])

    // Tutorial
    const tutorial = useTutorialState('utbt:playersPageTutorial:v1')
    const [tutorialActive, setTutorialActive] = useState(false)
    const [tutorialStep, setTutorialStep] = useState(0)
    const [columnsMenuOpen, setColumnsMenuOpen] = useState(false)
    const searchRef = useRef<HTMLInputElement | null>(null)
    const columnsButtonRef = useRef<HTMLButtonElement | null>(null)
    const sortHeaderRef = useRef<HTMLButtonElement | null>(null)
    const firstRowPlayerRef = useRef<HTMLElement | null>(null)

    const startTutorial = useCallback(() => { setTutorialStep(0); setTutorialActive(true) }, [])
    const closeTutorial = useCallback(() => {
        setTutorialActive(false)
        setTutorialStep(0)
        setColumnsMenuOpen(false)
    }, [])

    const serverParams = useMemo(() => ({
        search: debouncedSearch || undefined,
        sort: state.sortBy,
        order: state.sortDir,
    }), [debouncedSearch, state.sortBy, state.sortDir])

    type PageEntry = PlayerListRow[] | Promise<PlayerListRow[] | null>
    type CountEntry = number | Promise<number | null>
    const pageCacheRef = useRef<Record<string, PageEntry>>({})
    const countCacheRef = useRef<Record<string, CountEntry>>({})

    const keyFor = useCallback((p: number) =>
        JSON.stringify({ f: serverParams, s: pageSize, p }),
        [serverParams, pageSize])
    const countKey = useMemo(() => JSON.stringify(serverParams.search ?? ''), [serverParams.search])
    const querySig = useMemo(() => JSON.stringify({ f: serverParams, s: pageSize }), [serverParams, pageSize])
    const cacheFresh = caches.querySig === querySig

    useEffect(() => {
        pageCacheRef.current = {}
    }, [serverParams, pageSize])

    useEffect(() => {
        countCacheRef.current = {}
    }, [debouncedSearch])

    const fetchPageData = useCallback((p: number): Promise<PlayerListRow[] | null> => {
        const key = keyFor(p)
        const existing = pageCacheRef.current[key]
        if (existing !== undefined) {
            return Array.isArray(existing) ? Promise.resolve(existing) : existing
        }
        const offset = (p - 1) * pageSize
        const promise = fetchPlayers(accessToken, { ...serverParams, limit: pageSize, offset })
            .then(rows => { pageCacheRef.current[key] = rows; return rows })
            .catch(() => { delete pageCacheRef.current[key]; return null })
        pageCacheRef.current[key] = promise
        return promise
    }, [accessToken, serverParams, pageSize, keyFor])

    const fetchCountData = useCallback((): Promise<number | null> => {
        const existing = countCacheRef.current[countKey]
        if (existing !== undefined) {
            return typeof existing === 'number' ? Promise.resolve(existing) : existing
        }
        const promise = fetchPlayersCount(accessToken, { search: serverParams.search })
            .then(count => { countCacheRef.current[countKey] = count; return count })
            .catch(() => { delete countCacheRef.current[countKey]; return null })
        countCacheRef.current[countKey] = promise
        return promise
    }, [accessToken, serverParams.search, countKey])

    const loadPage = useCallback(async (isCancelled: () => boolean = () => false) => {

        const prefetchNeighbours = (totalPages: number) => {
            if (state.currentPage > 1 && !(keyFor(state.currentPage - 1) in pageCacheRef.current)) {
                fetchPageData(state.currentPage - 1)
            }
            if (state.currentPage < totalPages && !(keyFor(state.currentPage + 1) in pageCacheRef.current)) {
                fetchPageData(state.currentPage + 1)
            }
        }

        const cachedPageEntry = pageCacheRef.current[keyFor(state.currentPage)]
        const cachedCountEntry = countCacheRef.current[countKey]
        const cachedPage = Array.isArray(cachedPageEntry) ? cachedPageEntry : undefined
        const cachedCount = typeof cachedCountEntry === 'number' ? cachedCountEntry : undefined

        if (cachedPage) {
            onCachesChange(prev => ({ ...prev, players: cachedPage, totalCount: cachedCount ?? prev.totalCount, querySig }))
            setPageLoading(false)
            setError(null)
            prefetchNeighbours(cachedCount ? Math.max(1, Math.ceil(cachedCount / pageSize)) : Infinity)
            return
        }

        setPageLoading(true)
        try {
            const [rows, count] = await Promise.all([fetchPageData(state.currentPage), fetchCountData()])
            if (isCancelled()) return
            if (rows) {
                onCachesChange(prev => ({
                    ...prev,
                    players: rows,
                    totalCount: count ?? prev.totalCount,
                    lastRefreshIso: new Date().toISOString(),
                    querySig,
                }))
                setError(null)
                prefetchNeighbours(count ? Math.max(1, Math.ceil(count / pageSize)) : Infinity)
            } else {
                setError('Failed to load players.')
            }
        } finally {
            if (!isCancelled()) setPageLoading(false)
        }
    }, [accessToken, state.currentPage, pageSize, keyFor, countKey, querySig, fetchPageData, fetchCountData, onCachesChange])

    useEffect(() => {
        let cancelled = false
        loadPage(() => cancelled)
        return () => { cancelled = true }
    }, [loadPage])

    const totalCount = caches.totalCount
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
    const page = Math.min(state.currentPage, totalPages)

    // If the current page falls outside range (e.g. a search shrank the list),
    // pull it back in.
    useEffect(() => {
        if (cacheFresh && totalCount > 0 && state.currentPage > totalPages) {
            onStateChange(prev => ({ ...prev, currentPage: totalPages }))
        }
    }, [cacheFresh, totalCount, totalPages, state.currentPage, onStateChange])

    const setSearch = (value: string) =>
        onStateChange(prev => ({ ...prev, search: value, currentPage: 1 }))

    const handleSort = (field: PlayerSortField) => {
        onStateChange(prev => {
            if (prev.sortBy === field) {
                return { ...prev, sortDir: prev.sortDir === 'asc' ? 'desc' : 'asc', currentPage: 1 }
            }
            return { ...prev, sortBy: field, sortDir: ASC_FIRST_FIELDS.has(field) ? 'asc' : 'desc', currentPage: 1 }
        })
    }

    const directionFor = (field: PlayerSortField): SortDirection =>
        state.sortBy === field ? state.sortDir : null

    const toggleColumn = (id: PlayerColumnId) => {
        if (REQUIRED_COLUMNS.has(id)) return
        onStateChange(prev => ({
            ...prev,
            columnVisibility: { ...prev.columnVisibility, [id]: !prev.columnVisibility[id] },
        }))
    }

    const reorderColumn = (sourceId: PlayerColumnId, targetId: PlayerColumnId) => {
        if (sourceId === targetId) return
        onStateChange(prev => {
            const order = [...prev.columnOrder]
            const from = order.indexOf(sourceId)
            const to = order.indexOf(targetId)
            if (from < 0 || to < 0) return prev
            order.splice(from, 1)
            order.splice(to, 0, sourceId)
            return { ...prev, columnOrder: order }
        })
    }

    const refresh = () => {
        refreshCooldown.trigger(() => {
            pageCacheRef.current = {}
            countCacheRef.current = {}
            void loadPage()
        })
    }

    useRegisterPageRefresh({
        onRefresh: refresh,
        refreshing: pageLoading,
        disabled: !refreshCooldown.canRefresh,
        tooltip: refreshCooldown.canRefresh ? 'Refresh Data' : `Wait ${refreshCooldown.remainingSeconds}s`,
    })

    const visibleColumns = useMemo(
        () => state.columnOrder.filter(id => state.columnVisibility[id] || REQUIRED_COLUMNS.has(id)),
        [state.columnOrder, state.columnVisibility],
    )

    const [resolved, setResolved] = useState<Set<PlayerColumnId> | null>(null)
    const handleResolve = useCallback((ids: Set<string>) => {
        setResolved(ids as Set<PlayerColumnId>)
    }, [])
    const [compactMode, setCompactMode] = useState(false)
    const handleCompactChange = useCallback((compact: boolean) => setCompactMode(compact), [])

    const effectiveColumns = useMemo(
        () => resolved ? visibleColumns.filter(id => resolved.has(id)) : visibleColumns,
        [visibleColumns, resolved],
    )
    const visibleColumnCount = effectiveColumns.length

    const players = caches.players
    const showSkeleton = !error && (!cacheFresh || (pageLoading && players.length === 0))
    useNavScrollRestore(!showSkeleton)

    const renderHeaderCell = (id: PlayerColumnId) => {
        const sortField = COLUMN_SORT_FIELD[id]
        return (
            <DataTableHeaderCell
                key={id}
                align={id === 'player' ? 'left' : 'center'}
                width={COLUMN_WIDTH[id]}
                className={cn(
                    'normal-case tracking-normal whitespace-nowrap',
                    // Center the label itself; the sort icon sits beside it without shifting it.
                    id !== 'player' && '[&>button]:relative [&>button]:gap-0 [&>button>svg]:absolute [&>button>svg]:left-full [&>button>svg]:ml-1',
                    // Match PlayerInfo's 32px avatar and gap-2.5 so the label starts above the name.
                    id === 'player' && '[&>button]:ml-[calc(2rem+0.625rem)]',
                )}
                sortable={!!sortField}
                sortDirection={sortField ? directionFor(sortField) : null}
                onSort={sortField ? () => handleSort(sortField) : undefined}
                buttonRef={id === 'rush_rank' ? sortHeaderRef : undefined}
            >
                {COLUMN_LABELS[id]}
            </DataTableHeaderCell>
        )
    }

    const playerCell = (id: PlayerColumnId, p: PlayerListRow, isFirst = false): React.ReactNode => {
        switch (id) {
            case 'player': {
                const isSelf = selfId != null && String(p.id) === String(selfId)
                return (
                    <div className="flex items-center gap-2 min-w-0">
                        <span ref={isFirst ? firstRowPlayerRef : undefined} className="inline-flex min-w-0">
                            <PlayerInfo
                                userId={p.id}
                                alias={p.alias}
                                title={p.active_title}
                                size="md"
                                highlight={isSelf}
                                showYouBadge={isSelf}
                            />
                        </span>
                        {p.banned && <BannedBadge reason={p.ban_reason} expires={p.ban_expires} />}
                    </div>
                )
            }
            case 'role': {
                const role = ROLE_LABELS[p.utbt_role]
                return role ? (
                    <span className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider',
                        role.className,
                    )}>
                        {role.label}
                    </span>
                ) : (
                    <span className="text-muted-foreground/40">—</span>
                )
            }
            case 'rush_rank':
                return <span className={cn('font-mono tabular-nums', p.rush_rank ? 'text-foreground' : 'text-muted-foreground/40')}>{rushRankText(p)}</span>
            case 'rush_rating':
                return <span className={cn('font-mono tabular-nums', p.rush_rating ? 'text-foreground' : 'text-muted-foreground/40')}>{rushRatingText(p)}</span>
            case 'registered_at':
                return (
                    <span className="text-muted-foreground">
                        {p.registered_at ? formatAddedDate(p.registered_at) : '—'}
                    </span>
                )
            default:
                return <MedalCount icon={MEDAL_ICON[id]} value={(p[id as keyof PlayerListRow] as number) ?? 0} />
        }
    }

    const renderCell = (id: PlayerColumnId, p: PlayerListRow, isFirst: boolean) => (
        <DataTableCell
            key={id}
            align={id === 'player' ? undefined : 'center'}
            className={id === 'registered_at' ? 'whitespace-nowrap' : undefined}
        >
            {playerCell(id, p, isFirst)}
        </DataTableCell>
    )

    const playerColumns: ResponsiveColumn<PlayerListRow>[] = state.columnOrder.map(id => ({
        id,
        hiddenByUser: !visibleColumns.includes(id),
        width: COLUMN_WIDTH[id],
        priority: COLUMN_PRIORITY[id],
        required: REQUIRED_COLUMNS.has(id) || id === 'rush_rank' || id === 'rush_rating',
        tier: COLUMN_TIER[id],
        label: COLUMN_LABELS[id],
        sortKey: COLUMN_SORT_FIELD[id],
        cell: p => playerCell(id, p),
    }))

    const cardPlaceholder = showSkeleton ? (
        Array.from({ length: Math.min(pageSize, AUTO_PAGE_SIZE_MAX_ROWS) }).map((_, i) => (
            <div key={i} className="h-14 mx-3 my-2 rounded-lg bg-hairline/5 animate-pulse" />
        ))
    ) : players.length === 0 ? (
        <div className="px-4 py-16 text-center text-muted-foreground">
            {debouncedSearch ? 'No players match your search.' : 'No players found.'}
        </div>
    ) : undefined

    const playerFace = (p: PlayerListRow) => {
        const isSelf = selfId != null && String(p.id) === String(selfId)
        return (
            <div className="flex items-center gap-3">
                <div className="flex flex-col items-end gap-0.5 shrink-0 text-right text-muted-foreground">
                    <span className="font-mono tabular-nums">{rushRankText(p)}</span>
                    <span className="w-10 text-[9px] uppercase leading-tight tracking-widest font-bold">{COLUMN_LABELS.rush_rank}</span>
                </div>
                <div className="min-w-0 flex-1 flex items-center gap-2">
                    <PlayerInfo
                        userId={p.id}
                        alias={p.alias}
                        title={p.active_title}
                        size="sm"
                        highlight={isSelf}
                        showYouBadge={isSelf}
                    />
                    {p.banned && <BannedBadge reason={p.ban_reason} expires={p.ban_expires} />}
                </div>
                <div className="flex flex-col items-end gap-0.5 shrink-0">
                    <span className={cn('font-mono tabular-nums font-bold leading-tight', p.rush_rating ? 'text-foreground' : 'text-muted-foreground/40')}>
                        {rushRatingText(p)}
                    </span>
                    <span className="whitespace-nowrap text-[9px] uppercase tracking-widest text-muted-foreground font-bold">{COLUMN_LABELS.rush_rating}</span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <MedalCount icon={worldRecordIcon} value={p.world_records} />
                        <span className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">WRs</span>
                    </span>
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-4 flex flex-col overflow-hidden">
            <div className="flex items-end justify-between shrink-0">
                <div>
                    <h1 className="text-2xl font-bold text-foreground leading-tight">Players</h1>
                    <p className={cn('text-xs text-muted-foreground mt-0.5', showSkeleton && 'invisible')}>
                        Showing {totalCount.toLocaleString()} {totalCount === 1 ? 'player' : 'players'}
                        {debouncedSearch && <span className="opacity-50"> matching “{debouncedSearch}”</span>}
                    </p>
                </div>
                <div className="flex items-center gap-1">
                    <Tooltip content="Launch Tutorial" side="bottom">
                        <button
                            type="button"
                            onClick={() => startTutorial()}
                            aria-label="Restart Players tutorial"
                            className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-hairline/5 transition-colors cursor-pointer"
                        >
                            <HelpCircle className="size-4" />
                        </button>
                    </Tooltip>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="relative flex-1 min-w-48 max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <input
                        ref={searchRef}
                        type="text"
                        placeholder="Search for a player..."
                        value={state.search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-9 pr-9 py-2 bg-card/50 border border-hairline/10 rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent-500/50 focus:bg-card/80 transition-colors"
                    />
                    {state.search && (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
                            aria-label="Clear search"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-hairline/10 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                            <X className="size-3.5" />
                        </button>
                    )}
                </div>

                {!compactMode && (
                    <ColumnsMenu<PlayerColumnId>
                        columnOrder={state.columnOrder}
                        columnVisibility={state.columnVisibility}
                        columnLabels={COLUMN_LABELS}
                        onToggle={toggleColumn}
                        onReorder={reorderColumn}
                        requiredColumns={REQUIRED_COLUMNS}
                        triggerRef={columnsButtonRef}
                        menuOpen={columnsMenuOpen}
                        onMenuOpenChange={setColumnsMenuOpen}
                    />
                )}
            </div>

            {error && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm shrink-0">
                    {error}
                </div>
            )}

            <DataTableShell
                responsive={{
                    columns: playerColumns,
                    onResolve: handleResolve,
                    compactAriaLabel: 'Players',
                    onCompactChange: handleCompactChange,
                    cards: {
                        rows: players,
                        rowKey: p => String(p.id),
                        face: playerFace,
                        onOpen: p => openPlayer(p.id),
                        placeholder: cardPlaceholder,
                        sort: {
                            key: state.sortBy,
                            direction: state.sortDir,
                            onSort: key => handleSort(key as PlayerSortField),
                        },
                    },
                }}
            >
                <DataTableHeaderRow theadDataAttr="data-utbt-players-thead">
                    {effectiveColumns.map(id => renderHeaderCell(id))}
                </DataTableHeaderRow>
                <tbody className="[&>tr]:h-16">
                    {showSkeleton ? (
                        Array.from({ length: pageSize }).map((_, i) => (
                            <DataTableSkeletonRow key={i} columnCount={visibleColumnCount} />
                        ))
                    ) : players.length === 0 ? (
                        <DataTableEmpty
                            colSpan={visibleColumnCount}
                            message={debouncedSearch ? 'No players match your search.' : 'No players found.'}
                        />
                    ) : (
                        players.map((p, index) => (
                            <DataTableRow key={p.id}>
                                {effectiveColumns.map(id => renderCell(id, p, index === 0))}
                            </DataTableRow>
                        ))
                    )}
                    {!showSkeleton && players.length > 0 && players.length < pageSize && (
                        <tr aria-hidden="true" style={{ height: (pageSize - players.length) * TABLE_ROW_HEIGHT_PX }}>
                            <td colSpan={visibleColumnCount} className="p-0" />
                        </tr>
                    )}
                </tbody>
            </DataTableShell>

            {totalCount > 0 && (
                <PaginationBar
                    page={page}
                    totalPages={totalPages}
                    pageSize={pageSize}
                    totalForCount={totalCount}
                    meta={debouncedSearch ? 'search' : undefined}
                    pageSizePreference={state.pageSizePreference}
                    autoPageSize={autoPageSize}
                    onPageChange={p => onStateChange(prev => ({ ...prev, currentPage: p }))}
                    onPageSizeChange={pref => onStateChange(prev => ({ ...prev, pageSizePreference: pref, currentPage: 1 }))}
                />
            )}

            <Modal
                isOpen={!tutorial.seen && !tutorialActive}
                onClose={tutorial.markSeen}
                title="First time here?"
                className="w-[95%] sm:w-[440px] max-w-md"
                offsetSidebar
                footer={
                    <div className="p-4 border-t border-border bg-muted/50 flex justify-end gap-2 shrink-0">
                        <Button variant="ghost" onClick={tutorial.markSeen}>
                            Skip
                        </Button>
                        <Button onClick={() => { tutorial.markSeen(); startTutorial() }}>
                            Start tutorial
                        </Button>
                    </div>
                }
            >
                <p className="text-sm text-muted-foreground">
                    Looks like it's your first time on the Players page! Would you like a quick tour of how to find and explore players? <br /><br />
                    If not, you can reopen it anytime using the <HelpCircle className="inline size-3.5 align-text-bottom" /> icon in the top right.
                </p>
            </Modal>

            {tutorialActive && (
                <Tutorial
                    ariaLabel="Players page tutorial"
                    steps={buildSteps(
                        { searchRef, columnsButtonRef, sortHeaderRef, firstRowPlayerRef },
                        { setColumnsMenuOpen },
                    )}
                    step={tutorialStep}
                    setStep={setTutorialStep}
                    onClose={closeTutorial}
                />
            )}
        </div>
    )
}

function rushRankText({ rush_rank }: PlayerListRow): string {
    return rush_rank ? `#${formatRush(rush_rank)}` : '—'
}

function rushRatingText({ rush_rating }: PlayerListRow): string {
    return formatRush(rush_rating || null)
}

function MedalCount({ icon, value }: { icon?: string; value: number }) {
    return (
        <span className={cn(
            'inline-flex items-center gap-1.5 font-mono tabular-nums',
            value > 0 ? 'text-foreground' : 'text-muted-foreground/40',
        )}>
            {icon && (
                <img
                    src={icon}
                    alt=""
                    width={16}
                    height={16}
                    className={cn('size-4 object-contain', value === 0 && 'opacity-40 grayscale')}
                />
            )}
            {value.toLocaleString()}
        </span>
    )
}

function BannedBadge({ reason, expires }: { reason: string | null; expires: string | null }) {
    const tooltip = (
        <span className="block normal-case tracking-normal">
            <span className="font-bold uppercase tracking-wider text-red-300">Banned</span>
            {reason && <span className="block mt-0.5 font-normal">{reason}</span>}
            {expires && <span className="block mt-0.5 font-normal text-foreground/60">Until {formatAddedDate(expires)}</span>}
        </span>
    )
    return (
        <Tooltip side="top" content={tooltip}>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-red-500/40 bg-red-500/10 text-red-300 text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-help">
                <ShieldAlert className="size-3" />
                Banned
            </span>
        </Tooltip>
    )
}
