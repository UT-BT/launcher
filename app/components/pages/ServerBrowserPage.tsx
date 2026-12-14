import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRefreshCooldown } from '@/app/hooks/useRefreshCooldown'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import { useNavScrollRestore } from '@/app/components/navigation/useNavScrollRestore'
import { AlertCircle, CircleDot, HelpCircle, RefreshCw, Search, UserCheck, Users, X } from 'lucide-react'
import { Modal } from '@/app/components/ui/modal'
import { Tutorial } from '@/app/components/shared/Tutorial'
import { useTutorialState } from '@/app/components/shared/useTutorialState'
import { buildSteps as buildServerTutorialSteps } from '@/app/components/pages/servers/serversTutorialSteps'
import { cn } from '@/lib/utils'
import { useLogger } from '@/app/hooks/use-logger'
import {
    DEFAULT_FILTERS, SEARCH_MAX_LENGTH, buildServerSections, regionCode, sanitizeServerFilters, sectionCounts, sectionEmptyLine,
    sectionName, sectionServers, serverTables, syncedGroupCounts,
    type FilterState, type ServerPreset, type ServerPresetFilters, type ServerRow, type ServerSectionId, type SyncedGroup,
} from '@/app/utils/server-utils'
import {
    SyncIcon, SyncedGroupCounts, SyncedGroupHeader, SyncedGroupTitle,
} from '@/app/components/pages/servers/ServerGroup'
import {
    MapName, PingCell, PlayerCell, ServerName, ServerRowActions, ServerThumbnail, WatchingCell,
    type RowJoin, type RowTogether,
} from '@/app/components/pages/servers/ServerCells'
import { GroupActions } from '@/app/components/pages/servers/GroupActions'
import { OwnOffHint } from '@/app/components/friends/FriendPlayButtons'
import { playWith } from '@/app/components/friends/playWithState'
import {
    gameDisabledReason, groupButton, groupPick, playAnswers, rowPick, togetherButton, type PlayAnswers, type PlayPick, type TogetherButton,
} from '@/app/utils/playTogether'
import { SYNC_MODE_OFF } from '@/app/utils/syncMe'
import { MAP_FLOOR_REM, serverColumnSpecs } from '@/app/components/pages/servers/serverColumns'
import { GROUP_EDGE, ServerTableRow, serverRowKey, type ServerRowCells } from '@/app/components/pages/servers/ServerTableRow'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { SYNC_ME_OPEN_REFRESH_MS } from '@/app/utils/syncMeStore'
import type { Server } from '@/app/utils/server-utils'

export type { Server }
import type {
    ServerBrowserCaches,
    ServerBrowserState,
    ServerColumnId,
} from './ServerBrowserPage.types'
import { ErrorModal } from '@/app/components/ErrorModal'
import { Button } from '@/app/components/ui/button'
import { FilterPresetsMenu } from '@/app/components/shared/FilterPresetsMenu'
import { capabilities, fetchGatewayServers } from '@/app/platform'
import { useServerJoin } from '@/app/hooks/useServerJoin'
import { DesktopAppNotice } from '@/app/components/desktopPromo/DesktopAppNotice'
import { useDesktopPromo } from '@/app/components/desktopPromo/useDesktopPromo'
import { useDeviceEnvironment } from '@/app/device/useDeviceEnvironment'
import type { UserProfile } from '@/app/utils/api'
import {
    DataTableShell, DataTableHeaderRow, DataTableHeaderCell, DataTableEmpty, DataTableSkeletonRow,
    type ResponsiveColumn,
} from '@/app/components/shared/DataTable'

const AUTO_REFRESH_MS = 60_000
const NO_ANSWERS: PlayAnswers = new Map()

const SEARCH_LABEL = 'Search maps, servers and players'
const SECTIONS: readonly ServerSectionId[] = ['playing', 'free']

const SECTION_ICON: Record<ServerSectionId, { icon: typeof Users; tint: string }> = {
    playing: { icon: Users, tint: 'bg-accent-500/15 text-accent-300' },
    free: { icon: CircleDot, tint: 'bg-emerald-500/15 text-emerald-400' },
}

const newPresetId = (): string => {
    try { return crypto.randomUUID() }
    catch { return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}` }
}

const filtersEqual = (a: FilterState, b: FilterState): boolean => {
    const regions = (x: string[]) => [...x].sort().join('\n')
    return (
        a.syncedOnly === b.syncedOnly &&
        a.friendsOnly === b.friendsOnly &&
        a.search === b.search &&
        regions(a.regions) === regions(b.regions)
    )
}

const CHIP =
    'inline-flex h-8 touch:min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer'

const chipClass = (active: boolean) => cn(
    CHIP,
    active
        ? 'border-accent-500/50 bg-accent-500/20 text-accent-200'
        : 'border-hairline/10 bg-card/50 text-muted-foreground hover:border-hairline/20 hover:text-foreground',
)

interface ServerBrowserPageProps {
    userProfile?: UserProfile
    installationStatus?: 'valid' | 'no-install' | 'unsupported' | null
    state: ServerBrowserState
    onStateChange: (updater: (prev: ServerBrowserState) => ServerBrowserState) => void
    caches: ServerBrowserCaches
    onCachesChange: (updater: (prev: ServerBrowserCaches) => ServerBrowserCaches) => void
    favoriteServerIds: Set<string>
    onToggleServerFavorite: (serverId: string) => void
    presets: ServerPreset[]
    onPresetsChange: (next: ServerPreset[]) => void
    onMapSelect?: (mapName: string) => void
}

export function ServerBrowserPage({
    userProfile, installationStatus, state, onStateChange, caches, onCachesChange,
    favoriteServerIds, onToggleServerFavorite, presets, onPresetsChange,
    onMapSelect,
}: ServerBrowserPageProps) {
    const logger = useLogger('ServerBrowserPage')
    const refreshCooldown = useRefreshCooldown()
    const [loading, setLoading] = useState(caches.servers.length === 0)
    const [error, setError] = useState<string | null>(null)
    const { join: handleJoin, notice: launchNotice, clearNotice: clearLaunchNotice } = useServerJoin()
    const desktopPromo = useDesktopPromo()
    const touch = useDeviceEnvironment(env => env.touch)
    const [activePresetId, setActivePresetId] = useState<string | null>(null)

    const searchRef = useRef<HTMLInputElement | null>(null)
    const regionRef = useRef<HTMLDivElement | null>(null)
    const togglesRef = useRef<HTMLDivElement | null>(null)
    const presetsButtonRef = useRef<HTMLButtonElement | null>(null)
    const firstSectionRef = useRef<HTMLElement | null>(null)
    const firstRowPlayerRef = useRef<HTMLElement | null>(null)
    const firstRowActionsRef = useRef<HTMLElement | null>(null)
    const firstGroupActionsRef = useRef<HTMLDivElement | null>(null)

    const tutorial = useTutorialState('utbt:serversPageTutorial:v1')
    const [tutorialActive, setTutorialActive] = useState(false)
    const [tutorialStep, setTutorialStep] = useState(0)
    const [presetsMenuOpen, setPresetsMenuOpen] = useState(false)

    const startTutorial = useCallback(() => {
        setTutorialStep(0)
        setTutorialActive(true)
    }, [])
    const closeTutorial = useCallback(() => {
        setTutorialActive(false)
        setTutorialStep(0)
        setPresetsMenuOpen(false)
    }, [])

    const pingAllServers = useCallback(async (serversToPing: Server[]) => {
        if (!capabilities.ping) return
        const uniqueIps = Array.from(new Set(serversToPing.map(s => s.ip)))
        const PING_CONCURRENCY = 6
        for (let i = 0; i < uniqueIps.length; i += PING_CONCURRENCY) {
            const batch = uniqueIps.slice(i, i + PING_CONCURRENCY)
            const results = await Promise.all(batch.map(async (ip) => {
                try {
                    return { ip, ping: await window.conveyor.game.pingServer(ip) }
                } catch (err) {
                    logger.error('Failed to ping server', { ip, error: err })
                    return null
                }
            }))
            const pingByIp = new Map<string, number>()
            for (const r of results) {
                if (r) pingByIp.set(r.ip, r.ping)
            }
            if (pingByIp.size === 0) continue
            onCachesChange(prev => ({
                ...prev,
                servers: prev.servers.map(s => {
                    const ping = pingByIp.get(s.ip)
                    return ping === undefined ? s : { ...s, ping }
                }),
            }))
        }
    }, [logger, onCachesChange])

    const accessToken = userProfile?.accessToken || null
    const sync = useSyncMe(accessToken, { refreshMs: SYNC_ME_OPEN_REFRESH_MS })
    const refreshSync = sync.refresh

    const fetchServers = useCallback(async (opts?: { silent?: boolean; withSync?: boolean }) => {
        const silent = opts?.silent === true
        if (!silent) setLoading(true)
        setError(null)
        try {
            if (opts?.withSync !== false) void refreshSync()
            const data = await fetchGatewayServers()
            onCachesChange(() => ({
                servers: data,
                lastRefreshIso: new Date().toISOString(),
            }))
            pingAllServers(data)
        } catch (err) {
            logger.error('Failed to fetch servers', { error: err })
            setError('Failed to load servers')
        } finally {
            if (!silent) setLoading(false)
        }
    }, [logger, onCachesChange, pingAllServers, refreshSync])

    useEffect(() => {
        fetchServers({ silent: caches.servers.length > 0, withSync: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        const interval = setInterval(async () => {
            try {
                if (capabilities.game) {
                    const isRunning = await window.conveyor.game.isGameRunning()
                    if (isRunning) return
                }
                fetchServers({ silent: true })
            } catch (err) {
                console.error('Failed to check game status during auto-refresh', err)
            }
        }, AUTO_REFRESH_MS)
        return () => clearInterval(interval)
    }, [fetchServers])

    const availableRegions = useMemo(() => {
        const regions = new Set<string>()
        caches.servers.forEach(s => {
            if (s.region) regions.add(s.region)
        })
        return Array.from(regions).sort()
    }, [caches.servers])

    const filters = useMemo(() => sanitizeServerFilters(state.filters), [state.filters])

    const friendIds = useMemo(
        () => accessToken && sync.data ? new Set<string>(sync.data.friends.map(friend => friend.id)) : null,
        [accessToken, sync.data],
    )
    const answers = useMemo(() => playAnswers(accessToken ? sync.data : null), [accessToken, sync.data])

    const sections = useMemo(
        () => buildServerSections(caches.servers, filters, friendIds),
        [caches.servers, filters, friendIds],
    )
    const tables = useMemo(() => serverTables(sections), [sections])
    const shownServers = useMemo(() => sectionServers(sections), [sections])

    const totalPlayerCount = useMemo(
        () => shownServers.reduce((sum, s) => sum + s.player_count, 0),
        [shownServers],
    )

    useRegisterPageRefresh({
        onRefresh: () => refreshCooldown.trigger(fetchServers),
        refreshing: loading,
        disabled: !refreshCooldown.canRefresh,
        tooltip: refreshCooldown.canRefresh ? 'Refresh servers' : `Wait ${refreshCooldown.remainingSeconds}s`,
    })

    const updateFilters = useCallback((next: FilterState) => {
        onStateChange(prev => ({ ...prev, filters: next }))
    }, [onStateChange])

    const resetFilters = useCallback(() => {
        onStateChange(prev => ({ ...prev, filters: DEFAULT_FILTERS }))
        setActivePresetId(null)
    }, [onStateChange])

    const hasActiveFilters = !filtersEqual(
        { ...filters, friendsOnly: filters.friendsOnly && friendIds !== null },
        DEFAULT_FILTERS,
    )

    const captureCurrentPreset = useCallback((): ServerPresetFilters => ({ filters }), [filters])

    const handleSavePreset = (name: string, payload: ServerPresetFilters) => {
        const id = newPresetId()
        onPresetsChange([...presets, { id, name, filters: payload }])
        setActivePresetId(id)
    }

    const handleLoadPreset = (p: ServerPreset) => {
        setActivePresetId(p.id)
        const raw = p.filters as Partial<ServerPresetFilters> | undefined
        onStateChange(prev => ({ ...prev, filters: sanitizeServerFilters(raw?.filters) }))
    }

    const handleDeletePreset = (p: ServerPreset) => {
        onPresetsChange(presets.filter(x => x.id !== p.id))
        if (activePresetId === p.id) setActivePresetId(null)
    }

    const activePreset = activePresetId ? presets.find(p => p.id === activePresetId) ?? null : null

    useEffect(() => {
        if (!activePreset) return
        if (!filtersEqual(filters, sanitizeServerFilters(activePreset.filters?.filters))) setActivePresetId(null)
    }, [activePreset, filters])

    const lastRefreshLabel = useMemo(() => {
        if (!caches.lastRefreshIso) return null
        try {
            return new Date(caches.lastRefreshIso).toLocaleTimeString(
                [], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false },
            )
        } catch { return null }
    }, [caches.lastRefreshIso])

    const showSkeleton = loading && caches.servers.length === 0
    useNavScrollRestore(!showSkeleton)

    const columns = useMemo(() => serverColumnSpecs({ ping: capabilities.ping, game: capabilities.game }), [])

    const [resolved, setResolved] = useState<Record<ServerSectionId, Set<ServerColumnId> | null>>({ playing: null, free: null })
    const resolvePlaying = useCallback((ids: Set<string>) => {
        setResolved(prev => ({ ...prev, playing: ids as Set<ServerColumnId> }))
    }, [])
    const resolveFree = useCallback((ids: Set<string>) => {
        setResolved(prev => ({ ...prev, free: ids as Set<ServerColumnId> }))
    }, [])
    const onResolve: Record<ServerSectionId, (ids: Set<string>) => void> = { playing: resolvePlaying, free: resolveFree }
    const visibleColumnsOf = (section: ServerSectionId) => {
        const ids = resolved[section]
        return columns.filter(column => !ids || ids.has(column.id))
    }

    const rowJoin: RowJoin | null = capabilities.game ? {
        disabledReason: gameDisabledReason(installationStatus),
        onPlay: server => handleJoin(server, false),
        onWatch: server => handleJoin(server, true),
    } : null

    const selfId = userProfile?.id != null ? String(userProfile.id) : null
    const ownOff = sync.data?.mode === SYNC_MODE_OFF
    const buttonContext = {
        signedIn: Boolean(accessToken), ownOff, loaded: answers !== null, gameReason: rowJoin?.disabledReason ?? null,
    }
    const togetherFor = (pick: PlayPick | null): RowTogether | null => {
        if (!rowJoin || !pick) return null
        const button = togetherButton(pick, buttonContext)
        const open = button.open
        return {
            label: button.label,
            tooltip: button.tooltip,
            disabledReason: button.disabledReason,
            onOpen: () => {
                if (open) playWith.open(open.target, caches.servers, { ask: open.ask })
            },
        }
    }

    const favoriteOf = (server: Server) => ({
        isFavorited: favoriteServerIds.has(server.id),
        onToggle: () => onToggleServerFavorite(server.id),
    })

    const serverCell = (id: ServerColumnId, server: Server): React.ReactNode => {
        switch (id) {
            case 'thumbnail': return <ServerThumbnail server={server} className="mx-auto" />
            case 'map': return <MapName server={server} onMapSelect={onMapSelect} />
            case 'server': return <ServerName server={server} touch={touch} />
            case 'player': return <PlayerCell server={server} friendIds={friendIds} />
            case 'watching': return <WatchingCell server={server} friendIds={friendIds} />
            case 'ping': return <PingCell server={server} />
            case 'actions': return (
                <ServerRowActions
                    server={server}
                    join={rowJoin}
                    together={togetherFor(rowPick(server, friendIds, selfId, answers ?? NO_ANSWERS))}
                    favorite={favoriteOf(server)}
                />
            )
        }
    }

    const serverColumns: ResponsiveColumn<ServerRow>[] = columns.map(column => ({
        ...column,
        cell: row => row.kind === 'server' ? serverCell(column.id, row.server) : null,
    }))

    const allRows = [...tables.playing, ...tables.free]
    const firstServerId = allRows.find(row => row.kind === 'server')?.server.id
    const firstSingleId = allRows.flatMap(row => row.kind === 'server' && row.groupId === null ? [row.server.id] : [])[0]
    const firstGroupId = allRows.flatMap(row => row.kind === 'group' ? [row.group.id] : [])[0]

    const cellRef = (id: ServerColumnId, server: Server) => {
        if (id === 'player' && server.id === firstServerId) return firstRowPlayerRef as React.RefObject<HTMLTableCellElement>
        if (id === 'actions' && server.id === firstSingleId) return firstRowActionsRef as React.RefObject<HTMLTableCellElement>
        return undefined
    }

    const groupTogether = (group: SyncedGroup): TogetherButton | null => {
        if (!rowJoin) return null
        const pick = groupPick(group, friendIds, selfId, answers ?? NO_ANSWERS)
        return pick && groupButton(pick, buttonContext)
    }

    const groupCell = (id: ServerColumnId, group: SyncedGroup): React.ReactNode => {
        const counts = syncedGroupCounts(group)
        switch (id) {
            case 'map': return <SyncedGroupTitle />
            case 'server': return <SyncedGroupCounts text={counts.servers} />
            case 'player': return <SyncedGroupCounts text={counts.playing} />
            case 'actions': return (
                <GroupActions
                    group={group}
                    together={groupTogether(group)}
                    watch={rowJoin && { disabledReason: rowJoin.disabledReason, onWatch: rowJoin.onWatch }}
                    selfId={selfId}
                    answers={answers ?? NO_ANSWERS}
                    servers={caches.servers}
                    friendIds={friendIds}
                    actionsRef={group.id === firstGroupId ? firstGroupActionsRef : undefined}
                />
            )
            default: return null
        }
    }

    const rowCells: ServerRowCells = { group: groupCell, server: serverCell, cellRef }

    const serverFace = (server: Server) => (
        <div className="flex min-w-0 items-center gap-3" data-server-row={server.id}>
            <ServerThumbnail server={server} />
            <div className="min-w-0 flex-1 space-y-0.5">
                <MapName server={server} onMapSelect={onMapSelect} />
                <PlayerCell server={server} friendIds={friendIds} />
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5 max-w-[45%]">
                <ServerName server={server} touch={touch} />
                <span className="inline-flex items-center gap-2">
                    {capabilities.ping && <PingCell server={server} />}
                    <WatchingCell server={server} friendIds={friendIds} />
                </span>
            </div>
            <ServerRowActions server={server} join={null} favorite={favoriteOf(server)} />
        </div>
    )

    const cardFace = (row: ServerRow) => {
        if (row.kind === 'group') return <SyncedGroupHeader group={row.group} />
        return serverFace(row.server)
    }

    const cardClass = (row: ServerRow): string | undefined => {
        if (row.kind === 'group') return cn('col-span-full bg-accent-500/[0.06]', GROUP_EDGE)
        return row.groupId !== null ? cn('bg-accent-500/[0.03]', GROUP_EDGE) : undefined
    }

    const skeletonCount = (section: ServerSectionId) => section === 'playing' ? 5 : 3

    const cardPlaceholder = (section: ServerSectionId) => showSkeleton ? (
        Array.from({ length: skeletonCount(section) }).map((_, i) => (
            <div key={i} className="h-14 mx-3 my-2 rounded-lg bg-hairline/5 animate-pulse" />
        ))
    ) : tables[section].length === 0 ? (
        <div className="px-4 py-6 text-center text-sm text-muted-foreground" data-server-empty={section}>{sectionEmptyLine(section, hasActiveFilters)}</div>
    ) : undefined

    const sectionHeading = (section: ServerSectionId) => {
        const counts = showSkeleton ? null : sectionCounts(section, sections)
        const { icon: Icon, tint } = SECTION_ICON[section]
        return (
            <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className={cn('inline-flex size-6 shrink-0 items-center justify-center rounded-md', tint)}>
                    <Icon className="size-3.5" />
                </span>
                <h2
                    ref={section === 'playing' ? firstSectionRef as React.RefObject<HTMLHeadingElement> : undefined}
                    className="min-w-0 truncate text-sm font-bold text-foreground"
                    data-server-section={section}
                >
                    {sectionName(section)}
                    {counts && <>{' '}<span className="font-medium text-muted-foreground tabular-nums">· {counts}</span></>}
                </h2>
                <span aria-hidden className="h-px min-w-6 flex-1 bg-hairline/10" />
            </div>
        )
    }

    const serverTable = (section: ServerSectionId) => {
        const rows = tables[section]
        const visibleColumns = visibleColumnsOf(section)
        return (
            <section key={section} className="space-y-2 shrink-0" data-server-table={section}>
                {sectionHeading(section)}
                <DataTableShell
                    responsive={{
                        columns: serverColumns,
                        onResolve: onResolve[section],
                        nameFloorRem: MAP_FLOOR_REM,
                        compactAriaLabel: sectionName(section),
                        cards: {
                            rows,
                            rowKey: serverRowKey,
                            face: cardFace,
                            rowClassName: cardClass,
                            placeholder: cardPlaceholder(section),
                        },
                    }}
                >
                    <DataTableHeaderRow theadDataAttr="data-utbt-servers-thead">
                        {visibleColumns.map(column => (
                            <DataTableHeaderCell
                                key={column.id}
                                width={column.width}
                                align={column.align}
                                className="normal-case tracking-normal whitespace-nowrap"
                            >
                                {column.header || null}
                            </DataTableHeaderCell>
                        ))}
                    </DataTableHeaderRow>
                    <tbody>
                        {showSkeleton ? (
                            Array.from({ length: skeletonCount(section) }).map((_, i) => (
                                <DataTableSkeletonRow key={i} columnCount={visibleColumns.length} />
                            ))
                        ) : rows.length === 0 ? (
                            <DataTableEmpty colSpan={visibleColumns.length} message={sectionEmptyLine(section, hasActiveFilters)} />
                        ) : (
                            rows.map(row => <ServerTableRow key={serverRowKey(row)} row={row} columns={visibleColumns} cells={rowCells} />)
                        )}
                    </tbody>
                </DataTableShell>
            </section>
        )
    }

    const pickRegion = (region: string | null) => updateFilters({
        ...filters,
        regions: region === null || (filters.regions.length === 1 && filters.regions[0] === region) ? [] : [region],
    })

    return (
        <div className="space-y-4 flex flex-col overflow-hidden">
            <div className="flex items-end justify-between shrink-0">
                <div>
                    <h1 className="text-2xl font-bold text-foreground leading-tight">Servers</h1>
                    {!showSkeleton ? (
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Currently {totalPlayerCount.toLocaleString()} {totalPlayerCount === 1 ? 'player' : 'players'} on {shownServers.length.toLocaleString()} {shownServers.length === 1 ? 'server' : 'servers'}
                            <i>{lastRefreshLabel && <> (Refreshed at {lastRefreshLabel})</>}</i>
                        </p>
                    ) : (
                        <div className="h-3 w-40 bg-hairline/5 rounded mt-1.5 animate-pulse" />
                    )}
                </div>
                <button
                    type="button"
                    onClick={startTutorial}
                    aria-label="Restart Servers tutorial"
                    title="Launch tutorial"
                    className="p-2 touch:min-h-11 touch:min-w-11 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-hairline/5 transition-colors cursor-pointer"
                >
                    <HelpCircle className="size-4" />
                </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="relative min-w-0 flex-1 basis-56 max-w-md">
                    <Search aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <input
                        ref={searchRef}
                        type="search"
                        value={filters.search}
                        maxLength={SEARCH_MAX_LENGTH}
                        onChange={e => updateFilters({ ...filters, search: e.target.value })}
                        aria-label={SEARCH_LABEL}
                        placeholder="Search maps, servers, players"
                        className="w-full pl-9 pr-9 py-2 bg-card/50 border border-hairline/10 rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent-500/50 [&::-webkit-search-cancel-button]:hidden"
                    />
                    {filters.search && (
                        <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => updateFilters({ ...filters, search: '' })}
                            className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex size-8 touch:size-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                            <X className="size-3.5" />
                        </button>
                    )}
                </div>
                <FilterPresetsMenu<ServerPresetFilters>
                    presets={presets}
                    activePreset={activePreset}
                    hasActiveFilters={hasActiveFilters}
                    onSave={handleSavePreset}
                    onLoad={handleLoadPreset}
                    onDelete={handleDeletePreset}
                    captureCurrentFilters={captureCurrentPreset}
                    onResetFilters={resetFilters}
                    placeholderExample="e.g. Germany, synced"
                    triggerRef={presetsButtonRef}
                    menuOpen={presetsMenuOpen}
                    onMenuOpenChange={setPresetsMenuOpen}
                />
            </div>

            <div className="flex min-w-0 items-center gap-2 overflow-x-auto shrink-0 pb-1 [scrollbar-width:thin]" data-server-filters>
                <div ref={togglesRef} role="group" aria-label="Show only" className="flex shrink-0 items-center gap-2">
                    {friendIds && (
                        <button
                            type="button"
                            aria-pressed={filters.friendsOnly}
                            onClick={() => updateFilters({ ...filters, friendsOnly: !filters.friendsOnly })}
                            className={chipClass(filters.friendsOnly)}
                        >
                            <UserCheck aria-hidden className="size-3.5" />
                            Friends playing
                        </button>
                    )}
                    <button
                        type="button"
                        aria-pressed={filters.syncedOnly}
                        onClick={() => updateFilters({ ...filters, syncedOnly: !filters.syncedOnly })}
                        className={chipClass(filters.syncedOnly)}
                    >
                        <SyncIcon className="text-current" />
                        Synced
                    </button>
                </div>
                <span aria-hidden className="h-5 w-px shrink-0 bg-hairline/10" />
                <div ref={regionRef} role="group" aria-label="Region" className="flex shrink-0 items-center gap-2">
                    <button type="button" aria-pressed={filters.regions.length === 0} onClick={() => pickRegion(null)} className={chipClass(filters.regions.length === 0)}>
                        All
                    </button>
                    {availableRegions.map(region => {
                        const active = filters.regions.includes(region)
                        return (
                            <button
                                key={region}
                                type="button"
                                aria-pressed={active}
                                title={region}
                                onClick={() => pickRegion(region)}
                                className={chipClass(active)}
                            >
                                {regionCode(region) ?? region}
                            </button>
                        )
                    })}
                </div>
            </div>

            {error && (
                <div className="flex items-center justify-between p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm shrink-0">
                    <span className="inline-flex items-center gap-2">
                        <AlertCircle className="size-4" />
                        {error}
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => fetchServers()} className="text-red-400 hover:text-red-300">
                        <RefreshCw className="size-4 mr-1" /> Retry
                    </Button>
                </div>
            )}

            {rowJoin && accessToken && ownOff && <OwnOffHint className="shrink-0" />}

            {capabilities.desktopPromo && desktopPromo.ambientVisible && (
                <DesktopAppNotice
                    source="servers"
                    message="Join servers in one click with the desktop app"
                    onDismiss={() => desktopPromo.dismiss('servers')}
                    className="shrink-0"
                />
            )}

            {SECTIONS.map(serverTable)}

            <ErrorModal
                isOpen={launchNotice !== null}
                onClose={clearLaunchNotice}
                title={launchNotice?.title}
                message={launchNotice?.message ?? ''}
            />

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
                    Looks like your first time on the Servers page. Want a quick tour of the features? <br /><br />
                    You can reopen it anytime with the <HelpCircle className="inline size-3.5 align-text-bottom" /> icon in the top right.
                </p>
            </Modal>

            {tutorialActive && (
                <Tutorial
                    ariaLabel="Servers page tutorial"
                    steps={buildServerTutorialSteps(
                        {
                            searchRef,
                            regionRef,
                            togglesRef,
                            presetsButtonRef,
                            firstSectionRef,
                            firstRowPlayerRef,
                            firstRowActionsRef,
                            firstGroupActionsRef,
                        },
                        { setPresetsMenuOpen },
                        { canJoin: capabilities.game },
                    )}
                    step={tutorialStep}
                    setStep={setTutorialStep}
                    onClose={closeTutorial}
                />
            )}
        </div>
    )
}
