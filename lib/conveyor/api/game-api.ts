import { ConveyorApi } from '@/lib/preload/shared'

export class GameApi extends ConveyorApi {
    launchGame = (ip: string, port: number, syncJoin: string | null, syncHold: string | null, follow: string | null) =>
        this.invoke('launchGame', ip, port, syncJoin, syncHold, follow)
    joinRunningGame = (ip: string, port: number, asSpectator: boolean, syncJoin: string | null, syncHold: string | null, follow: string | null) =>
        this.invoke('joinRunningGame', ip, port, asSpectator, syncJoin, syncHold, follow)
    launchGameStandalone = () => this.invoke('launchGameStandalone')
    fetchServers = () => this.invoke('fetchServers')
    fetchPatrons = () => this.invoke('fetchPatrons')
    pingServer = (ip: string) => this.invoke('pingServer', ip)
    validateCurrentInstallation = () => this.invoke('validateCurrentInstallation')
    isGameRunning = () => this.invoke('isGameRunning')
}
