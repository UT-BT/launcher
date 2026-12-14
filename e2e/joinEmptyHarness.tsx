import '@vitejs/plugin-react/preamble'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '../app/theme/ThemeProvider'
import { fetchGatewayServers } from '../app/platform'
import { JoinEmptyBar, JoinEmptyButton } from '../app/components/pages/servers/JoinEmptyButton'
import { JoinEmptyModal } from '../app/components/pages/servers/JoinEmptyModal'
import { freeServers } from '../app/utils/joinEmpty'
import type { Server } from '../app/utils/server-utils'
import '../app/styles/index.css'

const search = new URLSearchParams(window.location.search)

const gameOpen = search.get('game') === 'open'
const random = Number(search.get('random') ?? '0')
const token = search.get('token')
const favorites: ReadonlySet<string> = new Set((search.get('favorites') ?? '').split(',').filter(Boolean))

const harness = {
    launches: [] as { kind: 'launch' | 'switch'; ip: string; port: number; asSpectator: boolean; syncJoin: string | null; syncHold: string | null }[],
    ini: [] as string[],
    closed: 0,
}

Object.assign(window, { joinEmptyHarness: harness })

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
            launchGame: async (ip: string, port: number, syncJoin: string | null, syncHold: string | null) => {
                harness.launches.push({ kind: 'launch', ip, port, asSpectator: false, syncJoin, syncHold })
            },
            launchGameStandalone: async () => undefined,
            joinRunningGame: async (ip: string, port: number, asSpectator: boolean, syncJoin: string | null, syncHold: string | null) => {
                harness.launches.push({ kind: 'switch', ip, port, asSpectator, syncJoin, syncHold })
            },
            pingServer: async () => 40,
        },
    },
})

function JoinEmptyHarness() {
    const [servers, setServers] = useState<Server[] | null>(null)
    const [open, setOpen] = useState(false)

    useEffect(() => {
        void fetchGatewayServers().then(setServers)
    }, [])

    return (
        <div className="p-6">
            <JoinEmptyBar
                count={servers ? freeServers(servers).length : null}
                join={<JoinEmptyButton count={servers ? freeServers(servers).length : null} gameReason={null} onOpen={() => setOpen(true)} />}
            />
            {open && servers && (
                <JoinEmptyModal
                    seed={servers}
                    accessToken={token}
                    favoriteServerIds={favorites}
                    random={() => random}
                    onClose={() => {
                        harness.closed += 1
                        setOpen(false)
                    }}
                />
            )}
        </div>
    )
}

createRoot(document.getElementById('app') as HTMLElement).render(
    <ThemeProvider>
        <JoinEmptyHarness />
    </ThemeProvider>,
)
