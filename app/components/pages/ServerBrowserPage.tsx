import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRefreshCooldown } from '@/app/hooks/useRefreshCooldown'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import { useNavScrollRestore } from '@/app/components/navigation/useNavScrollRestore'
import {
    RefreshCw, Play, BadgeCheck, Signal, Swords, Gamepad2, HelpCircle, User,
    Twitch, Eye, SlidersHorizontal, AlertCircle,
    Clock, Flag, Lock, ChevronDown, ChevronRight, UserCheck,
} from 'lucide-react'
import { Modal } from '@/app/components/ui/modal'
import { Tutorial } from '@/app/components/shared/Tutorial'
import { useTutorialState } from '@/app/components/shared/useTutorialState'
import { buildSteps as buildServerTutorialSteps } from '@/app/components/pages/servers/serversTutorialSteps'
import { cn } from '@/lib/utils'
import { useLogger } from '@/app/hooks/use-logger'
import {
    CapacityValue, DEFAULT_FILTERS, FilterState, ServerPreset, ServerPresetFilters,
    ServerSortField, ServerType, buildServerList, displayServerName, getGameStatusText, getRegionFlag,
    friendsOnServer, getServerType, hasFreeSlot, listedServers, sanitizeServerFilters,
    type Server, type ServerGroupBlock, type ServerListEntry, type ServerPlayer,
} from '@/app/utils/server-utils'
import { SPECTATOR_BOT_ID, ServerPlayerList, byName, PlayerRow, playerCountColor } from '@/app/components/pages/servers/ServerPlayers'
import {
    ServerGroupDetail, ServerGroupHeading, ServerGroupServers, SyncIcon, groupPlayerList, groupSpectatorList,
    type GroupFriendJoin, type GroupJoin,
} from '@/app/components/pages/servers/ServerGroup'
import { FriendMarker } from '@/app/components/friends/FriendBits'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { useFriendJoin } from '@/app/hooks/useFriendJoin'
import { SYNC_MODE_OFF, type SyncFriend } from '@/app/utils/syncMe'

export type { Server }
import type {
    ServerBrowserCaches,
    ServerBrowserState,
    ServerColumnId,
} from './ServerBrowserPage.types'
import { ErrorModal } from '@/app/components/ErrorModal'
import { Tooltip } from '@/app/components/ui/tooltip'
import { Button } from '@/app/components/ui/button'
import { FavoriteStar } from '@/app/components/shared/FavoriteStar'
import { MapThumbnail } from '@/app/components/shared/MapThumbnail'
import { MapNavLink } from '@/app/components/shared/MapNavLink'
import { MultiFilterDropdown } from '@/app/components/ui/multi-filter-dropdown'
import { FilterPanelRow } from '@/app/components/ui/filter-panel-row'
import { FilterPresetsMenu } from '@/app/components/shared/FilterPresetsMenu'
import { ColumnsMenu } from '@/app/components/shared/ColumnsMenu'
import { capabilities, fetchGatewayServers } from '@/app/platform'
import { useServerJoin } from '@/app/hooks/useServerJoin'
import { DesktopAppNotice } from '@/app/components/desktopPromo/DesktopAppNotice'
import { useDesktopPromo } from '@/app/components/desktopPromo/useDesktopPromo'
import { useDeviceEnvironment } from '@/app/device/useDeviceEnvironment'
import { ActiveFilterChip } from '@/app/components/shared/ActiveFilterChip'
import { avatarSizeFor, getAvatarUrl, type UserProfile } from '@/app/utils/api'
import { displayMapName } from '@/app/utils/format'
import {
    DataTableShell, DataTableHeaderRow, DataTableHeaderCell, DataTableRow,
    DataTableCell, DataTableEmpty, DataTableSkeletonRow,
    type ColumnTier, type ResponsiveColumn,
} from '@/app/components/shared/DataTable'
import { DataTableExpandRow } from '@/app/components/shared/DataTableExpandRow'
import {
    DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
} from '@/app/components/ui/dropdown-menu'

type Player = ServerPlayer

const SERVER_COLUMN_LABELS: Record<ServerColumnId, string> = {
    thumbnail: 'Thumbnail',
    type: 'Type',
    name: 'Server',
    map: 'Map',
    region: 'Region',
    ping: 'Ping',
    players: 'Players',
    spectators: 'Spectators',
    status: 'Status',
    actions: 'Actions',
}

const COLUMN_LAYOUT: Record<ServerColumnId, { width?: string; align?: 'left' | 'center' | 'right' }> = {
    thumbnail: { width: '5rem', align: 'center' },
    type: { width: '3.5rem', align: 'center' },
    name: { align: 'left' },
    map: { width: '14rem', align: 'left' },
    region: { width: '6rem', align: 'center' },
    ping: { width: '6rem', align: 'center' },
    players: { width: '9rem', align: 'center' },
    spectators: { width: '8rem', align: 'center' },
    status: { width: '9rem', align: 'center' },
    actions: { width: '11rem', align: 'center' },
}

const REQUIRED_COLUMNS: ReadonlySet<ServerColumnId> = new Set(['name', 'actions'])

const RESPONSIVE_REQUIRED_COLUMNS: ReadonlySet<ServerColumnId> = new Set([
    'name', 'actions', 'players', 'spectators',
])

const COLUMN_PRIORITY: Partial<Record<ServerColumnId, number>> = {
    map: 60,
    ping: 80,
    region: 80,
    status: 20,
    type: 35,
    thumbnail: 30,
}

const COLUMN_TIER: Record<ServerColumnId, ColumnTier> = {
    thumbnail: 'decorative',
    type: 'detail',
    name: 'essential',
    map: 'essential',
    region: 'essential',
    ping: 'detail',
    players: 'detail',
    spectators: 'detail',
    status: 'essential',
    actions: 'essential',
}

const SORTABLE_COLUMNS: Partial<Record<ServerColumnId, ServerSortField>> = {
    name: 'name',
    map: 'map',
    region: 'region',
    ping: 'ping',
    players: 'players',
    spectators: 'spectators',
}

const AUTO_REFRESH_MS = 60_000

const TYPE_OPTIONS: [ServerType, string][] = [
    ['Certified', 'Certified'],
    ['Duel', 'Duel'],
    ['Casual', 'Casual'],
]

const CAPACITY_OPTIONS: [CapacityValue, string][] = [
    ['has-players', 'Has players'],
    ['empty', 'Empty'],
    ['full', 'Full'],
]

const newPresetId = (): string => {
    try { return crypto.randomUUID() }
    catch { return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}` }
}

const SORT_FIELD_VALUES = new Set<string>(['type', 'name', 'map', 'region', 'ping', 'players', 'spectators'])

const filtersEqual = (a: FilterState, b: FilterState): boolean => {
    const sameArr = (x: string[], y: string[]) => {
        if (x.length !== y.length) return false
        const sx = [...x].sort(); const sy = [...y].sort()
        return sx.every((v, i) => v === sy[i])
    }
    return (
        a.favoritesOnly === b.favoritesOnly &&
        a.syncedOnly === b.syncedOnly &&
        a.friendsOnly === b.friendsOnly &&
        sameArr(a.types, b.types) &&
        sameArr(a.regions, b.regions) &&
        sameArr(a.capacity, b.capacity)
    )
}

const TypeIcon = ({ type, className = 'size-4' }: { type: ServerType, className?: string }) => {
    switch (type) {
        case 'Certified': return <BadgeCheck className={cn(className, 'text-yellow-500 fill-yellow-500/20')} />
        case 'Duel': return <Swords className={cn(className, 'text-red-500 fill-red-500/20')} />
        case 'Casual': return <Gamepad2 className={cn(className, 'text-green-500')} />
    }
}

const PASSWORD_REQUIRED = 'Password required'

const PasswordLock = ({ server, withTooltip = true, withText = false }: { server: Server; withTooltip?: boolean; withText?: boolean }) => {
    if (server.password_protected !== true) return null
    if (withText) return (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-amber-300">
            <Lock aria-hidden className="size-3.5" />
            {PASSWORD_REQUIRED}
        </span>
    )
    const lock = (
        <span role="img" aria-label={PASSWORD_REQUIRED} className="inline-flex shrink-0">
            <Lock aria-hidden className="size-3.5 text-amber-300" />
        </span>
    )
    return withTooltip ? <Tooltip content={PASSWORD_REQUIRED} side="top">{lock}</Tooltip> : lock
}

const RegionFlag = ({ region, className }: { region: string; className?: string }) => (
    <img
        src={getRegionFlag(region)}
        alt={region}
        width={24}
        height={16}
        loading="lazy"
        decoding="async"
        className={cn('h-4 w-6 object-cover rounded-[2px] border border-hairline/10', className)}
    />
)

const PingBadge = ({ ping }: { ping: number | undefined }) => {
    const pingColor = !ping ? 'text-muted-foreground' :
        ping < 100 ? 'text-green-500' :
            ping < 200 ? 'text-yellow-500' : 'text-red-500'
    return (
        <div className={cn('inline-flex items-center gap-1.5 text-xs font-bold tabular-nums', pingColor)}>
            <Signal className="size-3.5" />
            {ping ? `${ping}ms` : '...'}
        </div>
    )
}

const SERVER_PLAYER_AVATAR_PX = 20

const avatarUrlFor = (player: Player): string | null =>
    player.id && player.id.length > 5
        ? getAvatarUrl(player.id, avatarSizeFor(SERVER_PLAYER_AVATAR_PX))
        : null

const AvatarStack = ({ players }: { players: Player[] }) => {
    const visible = players.slice(0, 3)
    const remaining = players.length - visible.length
    return (
        <div className="flex items-center -space-x-1.5">
            {visible.map((p, i) => {
                const isBot = p.id === SPECTATOR_BOT_ID
                const avatar = avatarUrlFor(p)
                return (
                    <div
                        key={`${p.id}-${p.name}-${i}`}
                        className={cn(
                            'size-5 rounded-full overflow-hidden border-2 border-card bg-black/40 shrink-0 flex items-center justify-center',
                            p.is_spectator && 'opacity-50',
                        )}
                    >
                        {isBot ? (
                            <Twitch className="size-3 text-[#9146FF] fill-[#9146FF]/20" />
                        ) : avatar ? (
                            <img
                                src={avatar}
                                alt=""
                                width={SERVER_PLAYER_AVATAR_PX}
                                height={SERVER_PLAYER_AVATAR_PX}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                    (e.target as HTMLImageElement).src =
                                        `https://cdn.discordapp.com/embed/avatars/${parseInt(p.id) % 5}.png`
                                }}
                            />
                        ) : (
                            <User className="size-3 text-foreground/70" />
                        )}
                    </div>
                )
            })}
            {remaining > 0 && (
                <div className="size-5 rounded-full border-2 border-card bg-hairline/10 text-[9px] font-bold text-foreground/80 flex items-center justify-center shrink-0">
                    +{remaining}
                </div>
            )}
        </div>
    )
}

interface PlayerListCellProps {
    players: Player[]
    displayText: string
    displayColor: string
    singular: string
    plural: string
}

const PlayerListCell = ({ players, displayText, displayColor, singular, plural }: PlayerListCellProps) => {
    const sorted = useMemo(() => byName(players), [players])

    const trigger = (
        <div className={cn(
            'inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 px-2 py-1 rounded border transition-colors',
            sorted.length > 0
                ? 'bg-card/50 border-hairline/5 hover:border-hairline/20 hover:bg-card/80 cursor-pointer'
                : 'bg-card/30 border-hairline/5 cursor-default',
        )}>
            <span className={cn('text-xs font-bold tabular-nums', displayColor)}>
                {displayText}
            </span>
            {sorted.length > 0 && <AvatarStack players={sorted} />}
        </div>
    )

    if (sorted.length === 0) return trigger

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                <button type="button" className="inline-flex">{trigger}</button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                className="min-w-64 max-w-80 max-h-[60vh] overflow-y-auto"
                onClick={e => e.stopPropagation()}
            >
                <div className="px-2 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground border-b border-hairline/5">
                    {sorted.length} {sorted.length === 1 ? singular : plural}
                </div>
                <div className="p-1 space-y-0.5">
                    {sorted.map((p, i) => <PlayerRow key={`${p.id}-${p.name}-${i}`} player={p} />)}
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    )
}

const StatusBadge = ({ server, className }: { server: Server; className?: string }) => {
    const text = getGameStatusText(server)
    const isEnded = text === 'Match Ended' || text === 'Overtime'
    return (
        <div className={cn(
            'inline-flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap',
            isEnded
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                : 'bg-hairline/5 border-hairline/5 text-muted-foreground',
            className,
        )}>
            {isEnded ? <Flag className="size-3" /> : <Clock className="size-3" />}
            {text}
        </div>
    )
}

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

    const filtersButtonRef = useRef<HTMLButtonElement | null>(null)
    const columnsButtonRef = useRef<HTMLButtonElement | null>(null)
    const presetsButtonRef = useRef<HTMLButtonElement | null>(null)
    const sortHeaderRef = useRef<HTMLButtonElement | null>(null)
    const firstRowFavRef = useRef<HTMLElement | null>(null)
    const firstRowPlayersRef = useRef<HTMLElement | null>(null)
    const firstRowSpectatorsRef = useRef<HTMLElement | null>(null)
    const firstRowStatusRef = useRef<HTMLElement | null>(null)
    const firstRowJoinRef = useRef<HTMLElement | null>(null)

    const tutorial = useTutorialState('utbt:serversPageTutorial:v1')
    const [tutorialActive, setTutorialActive] = useState(false)
    const [tutorialStep, setTutorialStep] = useState(0)
    const [presetsMenuOpen, setPresetsMenuOpen] = useState(false)
    const [columnsMenuOpen, setColumnsMenuOpen] = useState(false)

    const startTutorial = useCallback(() => {
        setTutorialStep(0)
        setTutorialActive(true)
    }, [])
    const closeTutorial = useCallback(() => {
        setTutorialActive(false)
        setTutorialStep(0)
        setPresetsMenuOpen(false)
        setColumnsMenuOpen(false)
        onStateChange(prev => ({ ...prev, filtersPanelOpen: false }))
    }, [onStateChange])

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

    const fetchServers = useCallback(async (opts?: { silent?: boolean }) => {
        const silent = opts?.silent === true
        if (!silent) setLoading(true)
        setError(null)
        try {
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
    }, [logger, onCachesChange, pingAllServers])

    useEffect(() => {
        fetchServers({ silent: caches.servers.length > 0 })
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

    const accessToken = userProfile?.accessToken || null
    const sync = useSyncMe(accessToken, { live: true })
    const friends = useMemo(
        () => accessToken && sync.data ? new Map<string, SyncFriend>(sync.data.friends.map(friend => [friend.id, friend])) : null,
        [accessToken, sync.data],
    )
    const friendIds = useMemo(
        () => accessToken ? new Set<string>(friends?.keys() ?? []) : null,
        [accessToken, friends],
    )
    const friendNames = useMemo(
        () => friends ? new Map([...friends.values()].map(friend => [friend.id, friend.name])) : null,
        [friends],
    )
    const friendJoin = useFriendJoin(caches.servers)

    const serverList = useMemo(
        () => buildServerList(caches.servers, filters, favoriteServerIds, state.sortBy, state.sortDir, friendIds),
        [caches.servers, filters, state.sortBy, state.sortDir, favoriteServerIds, friendIds],
    )
    const processedServers = useMemo(() => listedServers(serverList), [serverList])
    const [openGroups, setOpenGroups] = useState<ReadonlySet<number>>(() => new Set())
    const toggleGroup = useCallback((id: number) => setOpenGroups(prev => {
        const next = new Set(prev)
        if (!next.delete(id)) next.add(id)
        return next
    }), [])

    const totalPlayerCount = useMemo(
        () => processedServers.reduce((sum, s) => sum + s.player_count, 0),
        [processedServers],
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

    const handleSort = useCallback((field: ServerSortField) => {
        onStateChange(prev => {
            if (prev.sortBy === field) {
                return { ...prev, sortDir: prev.sortDir === 'asc' ? 'desc' : 'asc' }
            }
            return { ...prev, sortBy: field, sortDir: 'asc' }
        })
    }, [onStateChange])

    const toggleColumn = useCallback((id: ServerColumnId) => {
        if (REQUIRED_COLUMNS.has(id)) return
        onStateChange(prev => ({
            ...prev,
            columnVisibility: { ...prev.columnVisibility, [id]: !prev.columnVisibility[id] },
        }))
    }, [onStateChange])

    const reorderColumn = useCallback((source: ServerColumnId, target: ServerColumnId) => {
        if (source === target) return
        onStateChange(prev => {
            const order = [...prev.columnOrder]
            const fromIdx = order.indexOf(source)
            const toIdx = order.indexOf(target)
            if (fromIdx === -1 || toIdx === -1) return prev
            order.splice(fromIdx, 1)
            const insertAt = order.indexOf(target)
            order.splice(insertAt, 0, source)
            return { ...prev, columnOrder: order }
        })
    }, [onStateChange])

    const toggleFiltersPanel = useCallback(() => {
        onStateChange(prev => ({ ...prev, filtersPanelOpen: !prev.filtersPanelOpen }))
    }, [onStateChange])

    const resetFilters = useCallback(() => {
        onStateChange(prev => ({ ...prev, filters: DEFAULT_FILTERS }))
        setActivePresetId(null)
    }, [onStateChange])

    const activeFilterCount = (
        (filters.types.length > 0 ? 1 : 0) +
        (filters.regions.length > 0 ? 1 : 0) +
        (filters.capacity.length > 0 ? 1 : 0) +
        (filters.favoritesOnly ? 1 : 0) +
        (filters.syncedOnly ? 1 : 0) +
        (filters.friendsOnly && accessToken ? 1 : 0)
    )
    const hasActiveFilters = activeFilterCount > 0

    const captureCurrentPreset = useCallback((): ServerPresetFilters => ({
        filters,
        sortBy: state.sortBy,
        sortDir: state.sortDir,
    }), [filters, state.sortBy, state.sortDir])

    const handleSavePreset = (name: string, payload: ServerPresetFilters) => {
        const id = newPresetId()
        const next = [...presets, { id, name, filters: payload }]
        onPresetsChange(next)
        setActivePresetId(id)
    }

    const handleLoadPreset = (p: ServerPreset) => {
        setActivePresetId(p.id)
        const raw = p.filters as Partial<ServerPresetFilters> | undefined
        onStateChange(prev => ({
            ...prev,
            filters: sanitizeServerFilters(raw?.filters),
            sortBy: typeof raw?.sortBy === 'string' && SORT_FIELD_VALUES.has(raw.sortBy) ? raw.sortBy : prev.sortBy,
            sortDir: raw?.sortDir === 'asc' || raw?.sortDir === 'desc' ? raw.sortDir : prev.sortDir,
        }))
    }

    const handleDeletePreset = (p: ServerPreset) => {
        onPresetsChange(presets.filter(x => x.id !== p.id))
        if (activePresetId === p.id) setActivePresetId(null)
    }

    const activePreset = activePresetId ? presets.find(p => p.id === activePresetId) ?? null : null

    useEffect(() => {
        if (!activePreset) return
        const matches = filtersEqual(filters, sanitizeServerFilters(activePreset.filters?.filters))
            && state.sortBy === activePreset.filters?.sortBy
            && state.sortDir === activePreset.filters?.sortDir
        if (!matches) setActivePresetId(null)
    }, [activePreset, filters, state.sortBy, state.sortDir])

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

    const displayColumnOrder = useMemo(
        () => state.columnOrder.filter(id =>
            (capabilities.ping || id !== 'ping') && (capabilities.game || id !== 'actions')),
        [state.columnOrder],
    )

    const [resolved, setResolved] = useState<Set<ServerColumnId> | null>(null)
    const handleResolve = useCallback((ids: Set<string>) => {
        setResolved(ids as Set<ServerColumnId>)
    }, [])
    const [compactMode, setCompactMode] = useState(false)
    const handleCompactChange = useCallback((compact: boolean) => setCompactMode(compact), [])

    const isEffectivelyVisible = useCallback(
        (id: ServerColumnId) => state.columnVisibility[id] && (!resolved || resolved.has(id)),
        [state.columnVisibility, resolved],
    )

    const renderHeader = (id: ServerColumnId): React.ReactNode => {
        if (!isEffectivelyVisible(id)) return null
        const layout = COLUMN_LAYOUT[id]
        const sortField = SORTABLE_COLUMNS[id]
        if (sortField) {
            return (
                <DataTableHeaderCell
                    key={id}
                    sortable
                    sortDirection={state.sortBy === sortField ? state.sortDir : null}
                    onSort={() => handleSort(sortField)}
                    buttonRef={id === 'name' ? sortHeaderRef : undefined}
                    width={layout.width}
                    align={layout.align}
                    className={cn(
                        'normal-case tracking-normal whitespace-nowrap',
                        // FavoriteStar (sm) is 22px wide, followed by gap-2.
                        id === 'name' && '[&>button]:ml-[1.875rem]',
                        // Center the text itself; the adjacent sort icon does not affect its position.
                        layout.align === 'center' && '[&>button]:relative [&>button]:gap-0 [&>button>svg]:absolute [&>button>svg]:left-full [&>button>svg]:ml-1 [&>button>svg]:shrink-0',
                    )}
                >
                    {SERVER_COLUMN_LABELS[id]}
                </DataTableHeaderCell>
            )
        }
        const showLabel = id !== 'thumbnail' && id !== 'actions' && id !== 'type'
        return (
            <DataTableHeaderCell key={id} width={layout.width} align={layout.align} className="normal-case tracking-normal whitespace-nowrap">
                {showLabel ? SERVER_COLUMN_LABELS[id] : null}
            </DataTableHeaderCell>
        )
    }

    const serverCell = (id: ServerColumnId, server: Server, isFirstRow = false): React.ReactNode => {
        const type = getServerType(server)
        const region = server.region
        switch (id) {
            case 'thumbnail':
                return <MapThumbnail mapName={server.map_name} className="mx-auto w-12 h-12 rounded shadow-sm" />
            case 'type':
                return (
                    <Tooltip content={type} side="top">
                        <span role="img" aria-label={type} className="inline-flex"><TypeIcon type={type} /></span>
                    </Tooltip>
                )
            case 'name': {
                const trimmed = displayServerName(server)
                return (
                    <div className="flex items-center gap-2 min-w-0">
                        <span ref={isFirstRow ? firstRowFavRef : undefined} className="inline-flex shrink-0">
                            <FavoriteStar
                                name={trimmed}
                                isFavorited={favoriteServerIds.has(server.id)}
                                onToggle={() => onToggleServerFavorite(server.id)}
                                size="sm"
                            />
                        </span>
                        <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-2">
                                <span className="min-w-0 truncate text-sm font-bold text-foreground" title={trimmed}>{trimmed}</span>
                                <PasswordLock server={server} />
                            </div>
                            {friendMarker(server)}
                        </div>
                    </div>
                )
            }
            case 'map':
                return onMapSelect ? (
                    <MapNavLink
                        mapName={server.map_name}
                        onMapSelect={onMapSelect}
                        className="text-sm font-semibold text-foreground truncate inline-block max-w-full align-middle text-left hover:text-accent-300 hover:underline underline-offset-2 transition-colors cursor-pointer"
                    >
                        {displayMapName(server.map_name)}
                    </MapNavLink>
                ) : (
                    <span className="text-sm font-semibold text-foreground truncate inline-block max-w-full align-middle">
                        {displayMapName(server.map_name)}
                    </span>
                )
            case 'region':
                return region ? (
                    <Tooltip content={region} side="top">
                        <RegionFlag region={region} className="inline-block align-middle" />
                    </Tooltip>
                ) : null
            case 'ping':
                return <PingBadge ping={server.ping} />
            case 'players':
                return (
                    <PlayerListCell
                        players={server.players.filter(p => !p.is_spectator)}
                        displayText={`${server.player_count}/${server.max_players}`}
                        displayColor={playerCountColor(server)}
                        singular="player"
                        plural="players"
                    />
                )
            case 'spectators':
                return (
                    <PlayerListCell
                        players={server.players.filter(p => p.is_spectator)}
                        displayText={String(server.spectators)}
                        displayColor="text-muted-foreground"
                        singular="spectator"
                        plural="spectators"
                    />
                )
            case 'status':
                return <StatusBadge server={server} />
            case 'actions': {
                const canJoin = installationStatus === 'valid' && server.player_count < server.max_players
                const canSpec = installationStatus === 'valid'
                const joinTooltip =
                    installationStatus === 'no-install' ? 'No valid UT99 installation found' :
                        installationStatus === 'unsupported' ? 'Unsupported game version' :
                            server.player_count >= server.max_players ? 'Server is full' :
                                'Join Server'
                const specTooltip =
                    installationStatus === 'no-install' ? 'No valid UT99 installation found' :
                        installationStatus === 'unsupported' ? 'Unsupported game version' :
                            'Spectate'
                return (
                    <div className="inline-flex items-center gap-1.5">
                        <Tooltip content={joinTooltip} side="top">
                            <span className="inline-flex">
                                <button
                                    type="button"
                                    onClick={() => handleJoin(server, false)}
                                    disabled={!canJoin}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border border-accent-500/30 bg-accent-500/10 text-accent-300 hover:bg-accent-500/25 hover:text-accent-100 hover:border-accent-500/50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-accent-500/10 disabled:hover:text-accent-300 disabled:hover:border-accent-500/30"
                                >
                                    <Play className="size-3 fill-current" />
                                    Join
                                </button>
                            </span>
                        </Tooltip>
                        <Tooltip content={specTooltip} side="top">
                            <span className="inline-flex">
                                <button
                                    type="button"
                                    onClick={() => handleJoin(server, true)}
                                    disabled={!canSpec}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border border-hairline/10 bg-hairline/5 text-muted-foreground hover:bg-hairline/10 hover:text-foreground hover:border-hairline/20 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-hairline/5 disabled:hover:text-muted-foreground disabled:hover:border-hairline/10"
                                >
                                    <Eye className="size-3" />
                                    Spec
                                </button>
                            </span>
                        </Tooltip>
                    </div>
                )
            }
        }
    }

    const serverPanelCell = (id: ServerColumnId, server: Server): React.ReactNode => {
        switch (id) {
            case 'type': {
                const type = getServerType(server)
                return (
                    <span className="inline-flex items-center gap-1.5">
                        <TypeIcon type={type} />
                        {type}
                        <PasswordLock server={server} withText={touch} />
                    </span>
                )
            }
            case 'players':
                return (
                    <ServerPlayerList
                        players={server.players.filter(p => !p.is_spectator)}
                        count={`${server.player_count}/${server.max_players}`}
                        countColor={playerCountColor(server)}
                    />
                )
            case 'spectators':
                return (
                    <ServerPlayerList
                        players={server.players.filter(p => p.is_spectator)}
                        count={String(server.spectators)}
                        countColor="text-muted-foreground"
                    />
                )
            default:
                return serverCell(id, server)
        }
    }

    const groupPanelCell = (id: ServerColumnId, group: ServerGroupBlock): React.ReactNode => {
        switch (id) {
            case 'type': {
                const types = [...new Set(group.listed.map(getServerType))]
                return (
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                        {types.map(type => (
                            <span key={type} className="inline-flex items-center gap-1.5">
                                <TypeIcon type={type} />
                                {type}
                            </span>
                        ))}
                    </span>
                )
            }
            case 'ping': {
                const pings = group.listed.flatMap(server => server.ping ? [server.ping] : [])
                return <PingBadge ping={pings.length > 0 ? Math.min(...pings) : undefined} />
            }
            case 'players':
                return groupPlayerList(group)
            case 'spectators':
                return groupSpectatorList(group)
            default:
                return null
        }
    }

    const groupJoin: GroupJoin | null = capabilities.game
        ? { canJoin: server => installationStatus === 'valid' && hasFreeSlot(server), onJoin: server => handleJoin(server, false) }
        : null

    const groupFriendJoin: GroupFriendJoin | null = capabilities.game && friends && sync.data
        ? {
            friends,
            control: {
                ownOff: sync.data.mode === SYNC_MODE_OFF,
                ready: installationStatus === 'valid',
                pending: friendJoin.pending,
                status: friendJoin.status,
                onJoin: friend => void friendJoin.joinFriend(friend),
            },
        }
        : null

    const friendMarker = (server: Server, className?: string) =>
        friendNames ? <FriendMarker names={friendsOnServer(server, friendNames)} className={className} /> : null

    const firstRowCellRef: Partial<Record<ServerColumnId, React.RefObject<HTMLElement | null>>> = {
        players: firstRowPlayersRef,
        spectators: firstRowSpectatorsRef,
        status: firstRowStatusRef,
        actions: firstRowJoinRef,
    }

    const renderCell = (id: ServerColumnId, server: Server, isFirstRow: boolean, className?: string): React.ReactNode => {
        if (!isEffectivelyVisible(id)) return null
        const cellRef = isFirstRow ? firstRowCellRef[id] as React.RefObject<HTMLTableCellElement> | undefined : undefined
        return (
            <DataTableCell key={id} align={COLUMN_LAYOUT[id].align} ref={cellRef} className={className}>
                {serverCell(id, server, isFirstRow)}
            </DataTableCell>
        )
    }

    const serverColumns: ResponsiveColumn<ServerListEntry>[] = displayColumnOrder.map(id => ({
        id,
        hiddenByUser: !state.columnVisibility[id],
        width: COLUMN_LAYOUT[id].width,
        priority: COLUMN_PRIORITY[id],
        required: RESPONSIVE_REQUIRED_COLUMNS.has(id),
        tier: COLUMN_TIER[id],
        label: SERVER_COLUMN_LABELS[id],
        sortKey: SORTABLE_COLUMNS[id],
        cell: entry => entry.kind === 'server' ? serverPanelCell(id, entry.server) : groupPanelCell(id, entry.group),
    }))

    const visibleColumnCount = displayColumnOrder.reduce(
        (count, id) => count + (isEffectivelyVisible(id) ? 1 : 0), 0,
    )

    const serverCardPlaceholder = showSkeleton ? (
        Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-16 mx-3 my-2 rounded-lg bg-hairline/5 animate-pulse" />
        ))
    ) : processedServers.length === 0 ? (
        <div className="px-4 py-16 text-center text-muted-foreground">No servers match your filters.</div>
    ) : undefined

    const serverFace = (server: Server) => {
        const type = getServerType(server)
        const trimmed = displayServerName(server)
        const canJoin = installationStatus === 'valid' && server.player_count < server.max_players
        return (
            <div className="space-y-2">
                <div className="flex items-center gap-2 min-w-0">
                    <FavoriteStar
                        name={trimmed}
                        isFavorited={favoriteServerIds.has(server.id)}
                        onToggle={() => onToggleServerFavorite(server.id)}
                        size="sm"
                    />
                    <span role="img" aria-label={type} className="inline-flex shrink-0"><TypeIcon type={type} /></span>
                    <span className="text-sm font-bold text-foreground truncate">{trimmed}</span>
                    {!touch && <PasswordLock server={server} withTooltip={false} />}
                    <span className={cn('ml-auto shrink-0 text-sm font-bold tabular-nums', playerCountColor(server))}>
                        {server.player_count}/{server.max_players}
                    </span>
                </div>
                {touch && <PasswordLock server={server} withText />}
                {friendMarker(server)}
                <div className="flex items-center gap-2 min-w-0">
                    {server.region && <RegionFlag region={server.region} className="shrink-0" />}
                    {onMapSelect ? (
                        <MapNavLink
                            mapName={server.map_name}
                            onMapSelect={onMapSelect}
                            className="text-sm font-semibold text-foreground truncate text-left hover:text-accent-300 hover:underline underline-offset-2 transition-colors cursor-pointer"
                        >
                            {displayMapName(server.map_name)}
                        </MapNavLink>
                    ) : (
                        <span className="text-sm font-semibold text-foreground truncate">
                            {displayMapName(server.map_name)}
                        </span>
                    )}
                    <StatusBadge server={server} className="ml-auto shrink-0" />
                </div>
                {capabilities.game && (
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => handleJoin(server, false)}
                            disabled={!canJoin}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border border-accent-500/30 bg-accent-500/10 text-accent-300 hover:bg-accent-500/25 hover:text-accent-100 hover:border-accent-500/50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            <Play className="size-3 fill-current" />
                            Join
                        </button>
                        <button
                            type="button"
                            onClick={() => handleJoin(server, true)}
                            disabled={installationStatus !== 'valid'}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border border-hairline/10 bg-hairline/5 text-muted-foreground hover:bg-hairline/10 hover:text-foreground hover:border-hairline/20 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            <Eye className="size-3" />
                            Spec
                        </button>
                    </div>
                )}
            </div>
        )
    }

    const groupFace = (group: ServerGroupBlock) => (
        <div className="space-y-3" data-sync-group={group.id}>
            <ServerGroupHeading group={group} onMapSelect={onMapSelect} />
            <ul className="space-y-3 border-l-2 border-accent-500/40 pl-3">
                {group.members.map(server => <li key={server.id} className="min-w-0">{serverFace(server)}</li>)}
            </ul>
        </div>
    )

    const firstServerId = processedServers[0]?.id
    const memberCellClass = 'border-l-2 border-accent-500/40'

    const renderServerRow = (server: Server, member: boolean) => {
        const firstVisible = displayColumnOrder.find(isEffectivelyVisible)
        return (
            <DataTableRow key={server.id} className={cn(member && 'bg-accent-500/[0.03]')} data-sync-member={member ? '' : undefined}>
                {displayColumnOrder.map(id => renderCell(
                    id, server, server.id === firstServerId, member && id === firstVisible ? memberCellClass : undefined,
                ))}
            </DataTableRow>
        )
    }

    const renderGroupRows = (group: ServerGroupBlock) => {
        const open = openGroups.has(group.id)
        const detailId = `server-group-${group.id}-detail`
        return (
            <Fragment key={`group-${group.id}`}>
                <DataTableRow className="bg-accent-500/[0.06] hover:bg-accent-500/[0.08]" data-sync-group={group.id}>
                    <DataTableCell colSpan={visibleColumnCount} className={memberCellClass}>
                        <div className="flex min-w-0 items-center gap-3">
                            <ServerGroupHeading group={group} onMapSelect={onMapSelect} />
                            <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={open ? detailId : undefined}
                                onClick={() => toggleGroup(group.id)}
                                className="ml-auto inline-flex shrink-0 items-center gap-1.5 px-3 py-1 touch:h-11 rounded-md text-xs font-medium border border-hairline/10 bg-hairline/5 text-muted-foreground hover:bg-hairline/10 hover:text-foreground hover:border-hairline/20 transition-colors cursor-pointer"
                            >
                                {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                                Group details
                            </button>
                        </div>
                    </DataTableCell>
                </DataTableRow>
                {open && (
                    <DataTableExpandRow id={detailId} colSpan={visibleColumnCount}>
                        <ServerGroupDetail group={group} join={groupJoin} friendJoin={groupFriendJoin} />
                    </DataTableExpandRow>
                )}
                {group.members.map(server => renderServerRow(server, true))}
            </Fragment>
        )
    }

    return (
        <div className="space-y-4 flex flex-col overflow-hidden">
            <div className="flex items-end justify-between shrink-0">
                <div>
                    <h1 className="text-2xl font-bold text-foreground leading-tight">Servers</h1>
                    {!showSkeleton ? (
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Currently {totalPlayerCount.toLocaleString()} {totalPlayerCount === 1 ? 'player' : 'players'} on {processedServers.length.toLocaleString()} {processedServers.length === 1 ? 'server' : 'servers'}
                            <i>{lastRefreshLabel && <> (Refreshed at {lastRefreshLabel})</>}</i>
                        </p>
                    ) : (
                        <div className="h-3 w-40 bg-hairline/5 rounded mt-1.5 animate-pulse" />
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <Tooltip content="Launch tutorial" side="bottom">
                        <button
                            type="button"
                            onClick={startTutorial}
                            aria-label="Restart Servers tutorial"
                            className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-hairline/5 transition-colors cursor-pointer"
                        >
                            <HelpCircle className="size-4" />
                        </button>
                    </Tooltip>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                    ref={filtersButtonRef}
                    type="button"
                    onClick={toggleFiltersPanel}
                    className={cn(
                        'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer',
                        state.filtersPanelOpen
                            ? 'bg-accent-500/20 border-accent-500/50 text-accent-300'
                            : 'bg-card/50 border-hairline/10 text-muted-foreground hover:text-foreground hover:border-hairline/20',
                    )}
                >
                    <SlidersHorizontal className="size-4" />
                    Filters
                    {activeFilterCount > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-accent-500 text-white">
                            {activeFilterCount}
                        </span>
                    )}
                </button>

                {!compactMode && (
                    <ColumnsMenu<ServerColumnId>
                        columnOrder={displayColumnOrder}
                        columnVisibility={state.columnVisibility}
                        columnLabels={SERVER_COLUMN_LABELS}
                        onToggle={toggleColumn}
                        onReorder={reorderColumn}
                        requiredColumns={REQUIRED_COLUMNS}
                        triggerRef={columnsButtonRef}
                        menuOpen={columnsMenuOpen}
                        onMenuOpenChange={setColumnsMenuOpen}
                    />
                )}

                <div className="ml-auto flex items-center gap-3 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5"><TypeIcon type="Certified" className="size-3.5" /> Certified</span>
                    <span className="inline-flex items-center gap-1.5"><TypeIcon type="Duel" className="size-3.5" /> Duel</span>
                    <span className="inline-flex items-center gap-1.5"><TypeIcon type="Casual" className="size-3.5" /> Casual</span>
                </div>
            </div>

            {hasActiveFilters && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {filters.types.map(t => (
                        <ActiveFilterChip
                            key={`type-${t}`}
                            label="Type"
                            value={t}
                            onClear={() => updateFilters({
                                ...filters,
                                types: filters.types.filter(x => x !== t),
                            })}
                        />
                    ))}
                    {filters.regions.map(r => (
                        <ActiveFilterChip
                            key={`region-${r}`}
                            label="Region"
                            value={r}
                            onClear={() => updateFilters({
                                ...filters,
                                regions: filters.regions.filter(x => x !== r),
                            })}
                        />
                    ))}
                    {filters.capacity.map(c => (
                        <ActiveFilterChip
                            key={`capacity-${c}`}
                            label="Capacity"
                            value={CAPACITY_OPTIONS.find(([v]) => v === c)?.[1] ?? c}
                            onClear={() => updateFilters({
                                ...filters,
                                capacity: filters.capacity.filter(x => x !== c),
                            })}
                        />
                    ))}
                    {filters.favoritesOnly && (
                        <ActiveFilterChip
                            label="Favorites only"
                            value="On"
                            onClear={() => updateFilters({ ...filters, favoritesOnly: false })}
                        />
                    )}
                    {filters.syncedOnly && (
                        <ActiveFilterChip
                            label="Synced"
                            value="On"
                            onClear={() => updateFilters({ ...filters, syncedOnly: false })}
                        />
                    )}
                    {filters.friendsOnly && accessToken && (
                        <ActiveFilterChip
                            label="Friends"
                            value="On"
                            onClear={() => updateFilters({ ...filters, friendsOnly: false })}
                        />
                    )}
                </div>
            )}

            {state.filtersPanelOpen && (
                <div className="bg-card/30 border border-hairline/10 rounded-xl p-4 space-y-4 shrink-0">
                    <FilterPanelRow label="Server">
                        <MultiFilterDropdown
                            label="Type"
                            values={filters.types}
                            onChange={v => updateFilters({ ...filters, types: v as ServerType[] })}
                            options={TYPE_OPTIONS}
                        />
                        <MultiFilterDropdown
                            label="Region"
                            values={filters.regions}
                            onChange={v => updateFilters({ ...filters, regions: v })}
                            options={availableRegions.map(r => [r, r] as [string, string])}
                            searchable
                        />
                    </FilterPanelRow>

                    <FilterPanelRow label="Status">
                        <MultiFilterDropdown
                            label="Capacity"
                            values={filters.capacity}
                            onChange={v => updateFilters({ ...filters, capacity: v as CapacityValue[] })}
                            options={CAPACITY_OPTIONS}
                        />
                        <label className="flex items-center gap-2 px-3 py-2 bg-card/50 border border-hairline/10 rounded-md text-sm text-foreground cursor-pointer hover:border-hairline/20 self-end">
                            <input
                                type="checkbox"
                                checked={filters.favoritesOnly}
                                onChange={e => updateFilters({ ...filters, favoritesOnly: e.target.checked })}
                                className="accent-yellow-400 cursor-pointer"
                            />
                            <span>Favorites only</span>
                            {favoriteServerIds.size > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
                                    {favoriteServerIds.size}
                                </span>
                            )}
                        </label>
                        <label className="flex items-center gap-2 px-3 py-2 bg-card/50 border border-hairline/10 rounded-md text-sm text-foreground cursor-pointer hover:border-hairline/20 self-end">
                            <input
                                type="checkbox"
                                checked={filters.syncedOnly}
                                onChange={e => updateFilters({ ...filters, syncedOnly: e.target.checked })}
                                className="accent-accent-500 cursor-pointer"
                            />
                            <SyncIcon />
                            <span>Synced</span>
                        </label>
                        {accessToken && (
                            <label className="flex items-center gap-2 px-3 py-2 bg-card/50 border border-hairline/10 rounded-md text-sm text-foreground cursor-pointer hover:border-hairline/20 self-end">
                                <input
                                    type="checkbox"
                                    checked={filters.friendsOnly}
                                    onChange={e => updateFilters({ ...filters, friendsOnly: e.target.checked })}
                                    className="accent-accent-500 cursor-pointer"
                                />
                                <UserCheck aria-hidden className="size-3.5 shrink-0 text-accent-300" />
                                <span>Friends</span>
                            </label>
                        )}
                    </FilterPanelRow>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-hairline/5">
                        <FilterPresetsMenu<ServerPresetFilters>
                            presets={presets}
                            activePreset={activePreset}
                            hasActiveFilters={hasActiveFilters}
                            onSave={handleSavePreset}
                            onLoad={handleLoadPreset}
                            onDelete={handleDeletePreset}
                            captureCurrentFilters={captureCurrentPreset}
                            onResetFilters={resetFilters}
                            placeholderExample="e.g. EU Certified only"
                            triggerRef={presetsButtonRef}
                            menuOpen={presetsMenuOpen}
                            onMenuOpenChange={setPresetsMenuOpen}
                        />
                    </div>
                </div>
            )}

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

            {capabilities.desktopPromo && desktopPromo.ambientVisible && (
                <DesktopAppNotice
                    source="servers"
                    message="Join servers in one click with the desktop app"
                    onDismiss={() => desktopPromo.dismiss('servers')}
                    className="shrink-0"
                />
            )}

            <DataTableShell
                responsive={{
                    columns: serverColumns,
                    onResolve: handleResolve,
                    compactAriaLabel: 'Servers',
                    onCompactChange: handleCompactChange,
                    cards: {
                        rows: serverList,
                        rowKey: entry => entry.kind === 'server' ? entry.server.id : `group-${entry.group.id}`,
                        face: entry => entry.kind === 'server' ? serverFace(entry.server) : groupFace(entry.group),
                        panel: entry => entry.kind === 'group' ? <ServerGroupServers group={entry.group} join={groupJoin} friendJoin={groupFriendJoin} /> : null,
                        placeholder: serverCardPlaceholder,
                        sort: {
                            key: state.sortBy,
                            direction: state.sortDir,
                            onSort: key => handleSort(key as ServerSortField),
                        },
                    },
                }}
            >
                <DataTableHeaderRow theadDataAttr="data-utbt-servers-thead">
                    {displayColumnOrder.map(id => renderHeader(id))}
                </DataTableHeaderRow>
                <tbody>
                    {showSkeleton ? (
                        Array.from({ length: 8 }).map((_, i) => (
                            <DataTableSkeletonRow key={i} columnCount={visibleColumnCount} />
                        ))
                    ) : processedServers.length === 0 ? (
                        <DataTableEmpty colSpan={visibleColumnCount} message="No servers match your filters." />
                    ) : (
                        serverList.map(entry => entry.kind === 'server'
                            ? renderServerRow(entry.server, false)
                            : renderGroupRows(entry.group))
                    )}
                </tbody>
            </DataTableShell>

            <ErrorModal
                isOpen={launchNotice !== null || friendJoin.notice !== null}
                onClose={() => { clearLaunchNotice(); friendJoin.clearNotice() }}
                title={(launchNotice ?? friendJoin.notice)?.title}
                message={(launchNotice ?? friendJoin.notice)?.message ?? ''}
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
                            filtersButtonRef,
                            columnsButtonRef,
                            presetsButtonRef,
                            sortHeaderRef,
                            firstRowFavRef,
                            firstRowPlayersRef,
                            firstRowSpectatorsRef,
                            firstRowStatusRef,
                            firstRowJoinRef,
                        },
                        {
                            openFilterPanel: () => onStateChange(prev => ({ ...prev, filtersPanelOpen: true })),
                            closeFilterPanel: () => onStateChange(prev => ({ ...prev, filtersPanelOpen: false })),
                            setPresetsMenuOpen,
                            setColumnsMenuOpen,
                        },
                    )}
                    step={tutorialStep}
                    setStep={setTutorialStep}
                    onClose={closeTutorial}
                />
            )}
        </div>
    )
}
