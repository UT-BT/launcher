import { useCallback, useState } from 'react'
import { capabilities } from '@/app/platform'
import { useLogger } from '@/app/hooks/use-logger'
import { joinServer, playStandalone, type GameLaunchPort, type JoinOptions, type JoinResult, type JoinTarget } from '@/app/utils/serverJoin'

export interface LaunchNotice {
    title: string
    message: string
}

export function desktopGamePort(): GameLaunchPort {
    const { ini, game } = window.conveyor
    return {
        readIniValue: (file, section, key) => ini.readIniValue(file, section, key),
        writeIniValue: (file, section, key, value) => ini.writeIniValue(file, section, key, value),
        isGameRunning: () => game.isGameRunning(),
        launchGame: (ip, port, syncJoin, syncHold) => game.launchGame(ip, port, syncJoin, syncHold),
        launchGameStandalone: () => game.launchGameStandalone(),
        joinRunningGame: (ip, port, asSpectator, syncJoin, syncHold) => game.joinRunningGame(ip, port, asSpectator, syncJoin, syncHold),
    }
}

export async function launchStandaloneGame(): Promise<void> {
    if (!capabilities.game) return
    try {
        await playStandalone(desktopGamePort())
    } catch (err) {
        console.error('Failed to launch game:', err)
    }
}

export function useServerJoin() {
    const logger = useLogger('ServerJoin')
    const [notice, setNotice] = useState<LaunchNotice | null>(null)

    const join = useCallback(async (server: JoinTarget, asSpectator: boolean, options?: JoinOptions): Promise<JoinResult | null> => {
        if (!capabilities.game) return null
        try {
            return await joinServer(desktopGamePort(), server, asSpectator, options)
        } catch (err) {
            logger.error('Failed to launch game', { error: err })
            setNotice({
                title: 'Launch Error',
                message: err instanceof Error ? err.message : 'An unknown error occurred while trying to launch the game.',
            })
            return null
        }
    }, [logger])

    const clearNotice = useCallback(() => setNotice(null), [])

    return { join, notice, clearNotice }
}
