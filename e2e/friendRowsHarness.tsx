import '@vitejs/plugin-react/preamble'
import { createRoot } from 'react-dom/client'
import { NavigationContext, type NavigationContextValue } from '../app/components/navigation/NavigationContext'
import { ThemeProvider } from '../app/theme/ThemeProvider'
import { FriendsTab } from '../app/components/friends/FriendsDockPanel'
import type { FriendPlay } from '../app/components/friends/FriendPlayButtons'
import type { SyncMe } from '../app/utils/syncMe'
import '../app/styles/index.css'

const AMBER = '900000000000000001'
const BASALT = '900000000000000002'

const DATA: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [
        { id: AMBER, name: 'AmberFox', playing: { server_id: 's1', map_name: 'CTF-BT-TestSkyline', spectator: false }, online: false },
        { id: BASALT, name: 'BasaltFox', playing: { server_id: 's2', map_name: 'CTF-BT-TestHarbor', spectator: false }, online: false },
    ],
    requests: { received: [], sent: [] },
    blocked: [],
    joinable: [{ id: AMBER, answer: 'play' }],
}

const harness = {
    played: [] as string[],
    watched: [] as string[],
}

Object.assign(window, { friendRowsHarness: harness })

const PLAY: FriendPlay = {
    disabledReason: null,
    ownOff: false,
    onPlay: target => harness.played.push(target.id),
    onWatch: friend => harness.watched.push(friend.id),
}

const NAVIGATION: NavigationContextValue = {
    entry: { id: 1, view: 'servers', params: {}, state: {} },
    currentView: 'servers',
    navigate: () => undefined,
    replaceParams: () => undefined,
    back: () => undefined,
    forward: () => undefined,
    canBack: false,
    canForward: false,
    getEntryState: <T,>(_key: string, def: T) => def,
    setEntryState: () => undefined,
    registerLeaveGuard: () => () => undefined,
}

createRoot(document.getElementById('app') as HTMLElement).render(
    <ThemeProvider>
        <NavigationContext.Provider value={NAVIGATION}>
            <div className="p-8" style={{ width: 360 }} data-harness-friend-rows>
                <FriendsTab data={DATA} busy={new Set()} write={() => undefined} play={PLAY} />
            </div>
        </NavigationContext.Provider>
    </ThemeProvider>,
)
