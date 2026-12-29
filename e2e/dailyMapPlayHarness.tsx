import '@vitejs/plugin-react/preamble'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '../app/theme/ThemeProvider'
import { PlayButton } from '../app/components/dailyMap/PlayButton'
import { capabilities } from '../app/platform'
import { DESKTOP_CAPABILITIES } from '../app/platform/capabilities'
import type { UserProfile } from '../app/utils/api'
import { dailyMapFixture } from '../app/utils/fixtures/dailyMapFixtures'
import '../app/styles/index.css'

const search = new URLSearchParams(window.location.search)

const harness = {
    launches: [] as { kind: 'launch' | 'switch'; ip: string; port: number; asSpectator: boolean; syncJoin: string | null; syncHold: string | null; follow: string | null }[],
    ini: [] as string[],
}

Object.assign(window, { dailyMapPlayHarness: harness })

if (search.get('app') !== 'web') {
    Object.assign(capabilities, DESKTOP_CAPABILITIES)
    Object.assign(window, {
        conveyor: {
            app: {
                validateCurrentInstallation: async () => ({ valid: search.get('install') !== 'none', version: '469d' }),
            },
            ini: {
                readIniValue: async () => undefined,
                writeIniValue: async (file: string, section: string, key: string, value: string) => {
                    harness.ini.push(`${file} [${section}] ${key}=${value}`)
                },
            },
            game: {
                isGameRunning: async () => search.get('game') === 'open',
                launchGame: async (ip: string, port: number, syncJoin: string | null, syncHold: string | null, follow: string | null) => {
                    harness.launches.push({ kind: 'launch', ip, port, asSpectator: false, syncJoin, syncHold, follow })
                },
                launchGameStandalone: async () => undefined,
                joinRunningGame: async (ip: string, port: number, asSpectator: boolean, syncJoin: string | null, syncHold: string | null, follow: string | null) => {
                    harness.launches.push({ kind: 'switch', ip, port, asSpectator, syncJoin, syncHold, follow })
                },
                pingServer: async (ip: string) => search.get('ping') === 'none' ? 999 : Number(ip.split('.').at(-1)),
            },
        },
    })
}

const DAY = dailyMapFixture(search.get('day') === 'cancelled' ? 'todayCancelled' : 'todayLive').day!

const VIEWER = { accessToken: 'play-token', id: '900', alias: 'TestViewer' } as UserProfile

createRoot(document.getElementById('app') as HTMLElement).render(
    <ThemeProvider>
        <div className="p-6" data-play-place>
            <PlayButton day={DAY} userProfile={search.get('signed') === 'out' ? undefined : VIEWER} />
        </div>
    </ThemeProvider>,
)
