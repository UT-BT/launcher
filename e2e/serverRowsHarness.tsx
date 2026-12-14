import '@vitejs/plugin-react/preamble'
import { useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { NavigationContext, type NavigationContextValue } from '../app/components/navigation/NavigationContext'
import { ThemeProvider } from '../app/theme/ThemeProvider'
import { DataTableHeaderCell, DataTableHeaderRow, DataTableShell, type ResponsiveColumn } from '../app/components/shared/DataTable'
import {
    MapName, PingCell, PlayerCell, ServerName, ServerRowActions, ServerThumbnail, WatchingCell,
    type RowJoin, type RowTogether,
} from '../app/components/pages/servers/ServerCells'
import { GroupActions } from '../app/components/pages/servers/GroupActions'
import { SyncedGroupCounts, SyncedGroupTitle } from '../app/components/pages/servers/ServerGroup'
import { ServerTableRow, serverRowKey, type ServerRowCells } from '../app/components/pages/servers/ServerTableRow'
import { MAP_FLOOR_REM, serverColumnSpecs } from '../app/components/pages/servers/serverColumns'
import { DEFAULT_FILTERS, buildServerSections, serverTables, syncedGroupCounts, type Server, type ServerPlayer, type ServerRow } from '../app/utils/server-utils'
import { PLAY_LINES } from '../app/utils/playTogether'
import type { ServerColumnId } from '../app/components/pages/ServerBrowserPage.types'
import '../app/styles/index.css'

const search = new URLSearchParams(window.location.search)
const width = Number(search.get('width')) || 960

const TOGETHER_LABELS = ['Play together', 'Ask to play', 'Not joinable'] as const

const GROUP = { id: 7, map_name: 'CTF-BT-Together', member_count: 12 }

const person = (id: string, name: string, isSpectator = false): ServerPlayer => ({
    id, name, alias: name, ping: 60, time: 300, team: 0, deaths: 0, is_spectator: isSpectator, active_title: null,
})

const server = (n: number, extra: Partial<Server>): Server => ({
    id: `s${n}`, ip: `192.0.2.${n}`, hostport: 7777, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (United States, Miami)`,
    map_name: `CTF-BT-ALongMapNameNumber${n}`, max_players: 1, player_count: 0, spectators: 0, time_limit_minutes: 0,
    remaining_time_seconds: 0, goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true,
    ruleset: 'certified', region: 'United States, Miami', tournament: false, password_protected: false, players: [], ping: 998,
    sync_group: null, ...extra,
})

const TITLE = { name: 'Legendary Speed Demon', rarity: 4 as const, color_r: 220, color_g: 160, color_b: 40 }

const busy = (n: number, extra: Partial<Server> = {}) =>
    server(n, {
        player_count: 1, spectators: 12,
        players: [
            { ...person(String(1000 + n), `AVeryLongPlayerName${n}`), active_title: TITLE },
            person(String(2000 + n), `AVeryLongSpectatorName${n}`, true),
        ],
        ...extra,
    })

const SERVERS: Server[] = [
    ...Array.from({ length: 11 }, (_, i) => busy(10 + i, { sync_group: GROUP })),
    server(30, { sync_group: GROUP }),
    busy(41),
    busy(42),
    busy(43),
    busy(44, { max_players: 2, hostname: '[UTBT.NET] - BunnyTrack Duel Server #44 (United States, Miami)' }),
    server(50, {}),
]

const FRIENDS: ReadonlySet<string> = new Set([...Array.from({ length: 10 }, (_, i) => String(1010 + i)), '1041', '1044'])

const LABEL_BY_SERVER: Record<string, string> = { s41: TOGETHER_LABELS[0], s42: TOGETHER_LABELS[1], s43: TOGETHER_LABELS[2] }

const join: RowJoin = { disabledReason: null, onPlay: () => undefined, onWatch: () => undefined }
const togetherFor = (label: string): RowTogether => ({ disabledReason: null, onOpen: () => undefined, label })
const favorite = { isFavorited: false, onToggle: () => undefined }

const columns = serverColumnSpecs({ ping: true, game: true })
const tables = serverTables(buildServerSections(SERVERS, DEFAULT_FILTERS, FRIENDS))

const cells: ServerRowCells = {
    group: (id, group) => {
        const counts = syncedGroupCounts(group)
        switch (id) {
            case 'map': return <SyncedGroupTitle />
            case 'server': return <SyncedGroupCounts text={counts.servers} />
            case 'player': return <SyncedGroupCounts text={counts.playing} />
            case 'actions': return (
                <GroupActions
                    group={group}
                    together={{ label: TOGETHER_LABELS[0], tooltip: PLAY_LINES.together, disabledReason: null, open: null }}
                    watch={{ disabledReason: null, onWatch: () => undefined }}
                    selfId={null}
                    answers={new Map()}
                    servers={SERVERS}
                    friendIds={FRIENDS}
                />
            )
            default: return null
        }
    },
    server: (id: ServerColumnId, row: Server) => {
        switch (id) {
            case 'thumbnail': return <ServerThumbnail server={row} className="mx-auto" />
            case 'map': return <MapName server={row} />
            case 'server': return <ServerName server={row} touch={false} />
            case 'player': return <PlayerCell server={row} friendIds={FRIENDS} />
            case 'watching': return <WatchingCell server={row} friendIds={FRIENDS} />
            case 'ping': return <PingCell server={row} />
            case 'actions': return (
                <ServerRowActions
                    server={row}
                    join={join}
                    together={togetherFor(LABEL_BY_SERVER[row.id] ?? TOGETHER_LABELS[0])}
                    favorite={favorite}
                />
            )
        }
    },
}

function HarnessNavigation({ children }: { children: ReactNode }) {
    const [state, setState] = useState<Record<string, unknown>>({})
    const value: NavigationContextValue = {
        entry: { id: 1, view: 'servers', params: {}, state },
        currentView: 'servers',
        navigate: () => undefined,
        replaceParams: () => undefined,
        back: () => undefined,
        forward: () => undefined,
        canBack: false,
        canForward: false,
        getEntryState: <T,>(key: string, def: T) => (key in state ? state[key] as T : def),
        setEntryState: (key, next) => setState(prev => ({ ...prev, [key]: next })),
        registerLeaveGuard: () => () => undefined,
    }
    return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>
}

const responsive: ResponsiveColumn<ServerRow>[] = columns.map(column => ({ ...column, cell: () => null }))

function HarnessTable({ rows }: { rows: ServerRow[] }) {
    const [resolved, setResolved] = useState<Set<string> | null>(null)
    const visible = columns.filter(column => !resolved || resolved.has(column.id))
    return (
        <>
            <DataTableShell responsive={{ columns: responsive, onResolve: setResolved, nameFloorRem: MAP_FLOOR_REM, tableOnly: true }}>
                <DataTableHeaderRow>
                    {visible.map(column => (
                        <DataTableHeaderCell key={column.id} width={column.width} align={column.align} className="normal-case tracking-normal whitespace-nowrap">
                            {column.header || null}
                        </DataTableHeaderCell>
                    ))}
                </DataTableHeaderRow>
                <tbody>
                    {rows.map(row => <ServerTableRow key={serverRowKey(row)} row={row} columns={visible} cells={cells} />)}
                </tbody>
            </DataTableShell>
        </>
    )
}

function ServerRowsHarness() {
    return (
        <div style={{ width }} className="flex flex-col gap-4" data-harness-table>
            <HarnessTable rows={tables.playing} />
            <HarnessTable rows={tables.free} />
        </div>
    )
}

createRoot(document.getElementById('app') as HTMLElement).render(
    <ThemeProvider>
        <HarnessNavigation>
            <ServerRowsHarness />
        </HarnessNavigation>
    </ThemeProvider>,
)
