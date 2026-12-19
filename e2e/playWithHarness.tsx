import '@vitejs/plugin-react/preamble'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '../app/theme/ThemeProvider'
import { PlayWithModal } from '../app/components/friends/PlayWithModal'
import { playWith } from '../app/components/friends/playWithState'
import '../app/styles/index.css'

const search = new URLSearchParams(window.location.search)

const gameOpen = search.get('game') === 'open'

const harness = {
    launches: [] as { kind: 'launch' | 'switch'; ip: string; port: number; asSpectator: boolean; syncJoin: string | null; syncHold: string | null; follow: string | null }[],
    ini: [] as string[],
}

Object.assign(window, { playWithHarness: harness })

Object.assign(window, {
    conveyor: {
        ini: {
            readIniValue: async () => undefined,
            writeIniValue: async (file: string, section: string, key: string, value: string) => {
                harness.ini.push(`${file} [${section}] ${key}=${value}`)
            },
        },
        game: {
            isGameRunning: async () => gameOpen,
            launchGame: async (ip: string, port: number, syncJoin: string | null, syncHold: string | null, follow: string | null) => {
                harness.launches.push({ kind: 'launch', ip, port, asSpectator: false, syncJoin, syncHold, follow })
            },
            launchGameStandalone: async () => undefined,
            joinRunningGame: async (ip: string, port: number, asSpectator: boolean, syncJoin: string | null, syncHold: string | null, follow: string | null) => {
                harness.launches.push({ kind: 'switch', ip, port, asSpectator, syncJoin, syncHold, follow })
            },
            pingServer: async () => 40,
        },
    },
})

playWith.open(
    { id: '900000000000000001', name: 'AmberFox', serverId: '00000000-0000-4000-c000-000000000001', mapName: 'CTF-BT-TestSkyline' },
    undefined,
    { ask: search.get('ask') === '1' },
)

createRoot(document.getElementById('app') as HTMLElement).render(
    <ThemeProvider>
        <PlayWithModal accessToken="play-token" selfId="900000000000000000" />
    </ThemeProvider>,
)
