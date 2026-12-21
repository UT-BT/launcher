import '@vitejs/plugin-react/preamble'
import { useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { NavigationContext, type NavigationContextValue } from '../app/components/navigation/NavigationContext'
import { ThemeProvider } from '../app/theme/ThemeProvider'
import { GroupActions } from '../app/components/pages/servers/GroupActions'
import { playWith } from '../app/components/friends/playWithState'
import { groupButton, groupPick, type PlayAnswers } from '../app/utils/playTogether'
import { DEFAULT_FILTERS, buildServerSections, type Server, type ServerPlayer } from '../app/utils/server-utils'
import '../app/styles/index.css'

const search = new URLSearchParams(window.location.search)

const SYNC = { id: 7, map_name: 'CTF-BT-Together', member_count: 4 }

const person = (id: string, name: string, isSpectator = false): ServerPlayer => ({
    id, name, alias: name, ping: 60, time: 300, team: 0, deaths: 0, is_spectator: isSpectator, active_title: null,
})

const server = (n: number, region: string, extra: Partial<Server>): Server => ({
    id: `s${n}`, ip: `192.0.2.${n}`, hostport: 7777, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (${region})`,
    map_name: 'CTF-BT-Together', max_players: 1, player_count: 0, spectators: 0, time_limit_minutes: 0,
    remaining_time_seconds: 0, goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true,
    ruleset: 'certified', region, tournament: false, password_protected: false, sync_ready: true, players: [], ping: 40, sync_group: SYNC, ...extra,
})

const AMBER = '900000000000000001'
const BASALT = '900000000000000002'
const CEDAR = '900000000000000003'

const FRIENDS: ReadonlySet<string> = new Set([CEDAR])

const SERVERS: Server[] = [
    server(1, 'Germany', { map_name: 'CTF-BT-Alpha', player_count: 1, players: [person(AMBER, 'AmberFox')] }),
    server(2, 'Poland', { map_name: 'CTF-BT-Bravo', player_count: 1, ping: 60, players: [person(BASALT, 'BasaltFox')] }),
    server(3, 'United Kingdom', { map_name: 'CTF-BT-Charlie', player_count: 1, ping: 80, spectators: 1, players: [person(CEDAR, 'CedarFox'), person('900000000000000009', 'Onlooker', true)] }),
    server(4, 'Germany', { ping: 90 }),
]

const ANSWERS: Record<string, PlayAnswers> = {
    play: new Map([[AMBER, 'ask'], [BASALT, 'play'], [CEDAR, 'ask']]),
    ask: new Map([[AMBER, 'ask'], [CEDAR, 'ask']]),
    none: new Map(),
}

const answers = ANSWERS[search.get('case') ?? 'ask'] ?? ANSWERS.ask

const group = buildServerSections(SERVERS, DEFAULT_FILTERS).playing.flatMap(entry => entry.kind === 'group' ? [entry.group] : [])[0]

const harness = {
    opened: [] as { target: string; serverId: string; ask: boolean }[],
    watched: [] as { serverId: string; follow: string | null }[],
}

Object.assign(window, { groupHarness: harness })

playWith.subscribe(() => {
    const request = playWith.getSnapshot()
    if (request) harness.opened.push({ target: request.target.id, serverId: request.target.serverId, ask: request.ask })
})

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

function GroupPickersHarness() {
    const pick = groupPick(group, null, null, answers)
    return (
        <div className="p-8" style={{ width: 480 }} data-harness-group>
            <GroupActions
                group={group}
                together={pick && groupButton(pick, { signedIn: true, ownOff: false, loaded: true, gameReason: null })}
                watch={{ disabledReason: null, onWatch: (server, follow) => harness.watched.push({ serverId: server.id, follow }) }}
                selfId={null}
                answers={answers}
                servers={SERVERS}
                friendIds={FRIENDS}
            />
        </div>
    )
}

createRoot(document.getElementById('app') as HTMLElement).render(
    <ThemeProvider>
        <HarnessNavigation>
            <GroupPickersHarness />
        </HarnessNavigation>
    </ThemeProvider>,
)
