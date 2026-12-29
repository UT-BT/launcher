import {
    friendServerOf, gameDisabledReason, linkConfirmed, pickInRegion, playChoices, playSteps, retryLine, sameMap,
    type InstallationStatus, type PlayChoice, type PlayStep, type PlayTarget,
} from '@/app/utils/playTogether'
import { runInRegion, runPlayTogether, watchLink, type FlowDeps, type LinkDeps } from '@/app/utils/playTogetherFlow'
import type { Region } from '@/app/utils/regionPicker'
import { getServerType, type Server } from '@/app/utils/server-utils'
import { SYNC_MODE_OFF, type SyncMe } from '@/app/utils/syncMe'

export const DAILY_PLAY_LINES = {
    play: 'Play',
    signedOut: 'Sign in to play the Map of the Day.',
    title: 'Play the Map of the Day',
    pickRegion: 'Choose a region',
    finding: 'Looking for the closest free server',
    alone: 'You will get your own server to play this map.',
    noPing: "Your ping to the servers isn't known. Pick a region.",
    started: 'Your server is ready. Have fun!',
    again: 'Try again',
} as const

export const playWithName = (partner: PlayTarget | null): string => partner ? `Play with ${partner.name}` : DAILY_PLAY_LINES.play

export const partnerLeftLine = (name: string): string => `${name} can't be joined any more, so you play on your own.`

export const FINDING_STEPS: PlayStep[] = [{ text: DAILY_PLAY_LINES.finding, ongoing: true }]

export const PARTNER_CHECK_MS = 4000

export interface DailyMapViewerOnMap {
    selfId: string | null
    mapName: string
}

const certifiedOnly = (servers: Server[]): Server[] => servers.filter(server => getServerType(server) === 'Certified')

export function dailyMapPartner(
    servers: Server[],
    sync: SyncMe | null,
    { selfId, mapName }: DailyMapViewerOnMap,
    onlyId: string | null = null,
): PlayTarget | null {
    if (!sync || sync.mode === SYNC_MODE_OFF) return null
    const friends = new Set(sync.friends.map(friend => friend.id))
    const withoutAsking = new Set(sync.joinable.filter(entry => entry.answer === 'play').map(entry => entry.id))
    const partners = certifiedOnly(servers)
        .filter(server => sameMap(server.map_name, mapName))
        .flatMap(server => server.players
            .filter(p => !p.is_spectator && p.id !== selfId && withoutAsking.has(p.id) && (onlyId === null || p.id === onlyId))
            .map((p): PlayTarget => ({ id: p.id, name: p.alias ?? p.name, serverId: server.id, mapName })))
    return partners.find(partner => friends.has(partner.id)) ?? partners[0] ?? null
}

export function dailyMapChoices(servers: Server[], partner: PlayTarget | null, mapName: string): PlayChoice[] {
    const certified = certifiedOnly(servers)
    return playChoices(certified, partner ? friendServerOf(certified, partner) : null, mapName)
}

export function dailyMapRegion(regions: readonly Region<PlayChoice>[]): Region<PlayChoice> | null {
    const [closest] = regions
    if (!closest) return null
    return closest.ping !== null || regions.length === 1 ? closest : null
}

export interface DailyPlayButton {
    label: string
    disabled: boolean
    reason: string | null
}

export function playButton({ signedIn, installation, partnerChecked, partner }: {
    signedIn: boolean
    installation: InstallationStatus
    partnerChecked: boolean
    partner: PlayTarget | null
}): DailyPlayButton {
    const { play, signedOut } = DAILY_PLAY_LINES
    if (!signedIn) return { label: play, disabled: true, reason: signedOut }
    if (!installation) return { label: play, disabled: true, reason: null }
    const reason = gameDisabledReason(installation)
    if (reason) return { label: play, disabled: true, reason }
    if (!partnerChecked) return { label: play, disabled: true, reason: null }
    return { label: playWithName(partner), disabled: false, reason: null }
}

export function installationStatusOf({ valid, version }: { valid: boolean; version?: string }): InstallationStatus {
    if (!valid) return 'no-install'
    return version === 'Unsupported' ? 'unsupported' : 'valid'
}

export function dailyMapSteps({ linked, ...step }: Parameters<typeof playSteps>[0] & { linked: boolean }): PlayStep[] {
    const steps = playSteps(step)
    return linked ? steps : steps.slice(0, -1)
}

export interface DailyPlayRun {
    phase: 'running' | 'linking' | 'linked' | 'started'
    server: Server
    done: number
    retry: string | null
    partner: PlayTarget | null
}

export interface DailyPlayDeps extends Omit<FlowDeps, 'partnerStays'>, LinkDeps {
    readSync: (signal: AbortSignal) => Promise<SyncMe>
    random: () => number
}

export interface DailyPlayRequest {
    viewer: DailyMapViewerOnMap
    partner: PlayTarget | null
    region: Region<PlayChoice>
    specific: PlayChoice | null
}

export type DailyPlayResult =
    | { status: 'finished' }
    | { status: 'cancelled' }
    | { status: 'failed'; message: string; failed: ReadonlySet<string> }

async function stillJoinable(deps: DailyPlayDeps, id: string, viewer: DailyMapViewerOnMap, signal: AbortSignal): Promise<boolean> {
    const reads = Promise.all([deps.readServers(), deps.readSync(signal)])
        .then(([servers, sync]) => dailyMapPartner(servers, sync, viewer, id) !== null, () => false)
    return Promise.race([reads, deps.sleep(PARTNER_CHECK_MS, signal).then(() => false)])
}

export async function runDailyMapPlay(
    deps: DailyPlayDeps,
    { viewer, partner, region, specific }: DailyPlayRequest,
    onChange: (change: Partial<DailyPlayRun>) => void,
    signal: AbortSignal,
): Promise<DailyPlayResult> {
    const { mapName, selfId } = viewer
    const current: { partner: PlayTarget | null; server: Server | null } = { partner, server: null }

    const partnerStays = async (id: string, stop: AbortSignal) => {
        const stays = await stillJoinable(deps, id, viewer, stop)
        if (!stays && !stop.aborted) {
            current.partner = null
            onChange({ partner: null })
        }
        return stays
    }
    const attempt = (server: Server, tryNumber: number) => {
        current.server = server
        onChange({ phase: 'running', server, done: 0, retry: tryNumber > 1 ? retryLine(region.name) : null })
        return runPlayTogether(
            { ...deps, partnerStays },
            { server, target: { id: current.partner?.id ?? null, mapName } },
            done => onChange({ done }),
            signal,
        )
    }
    const next = (failed: ReadonlySet<string>) => {
        const partnerLeft = partner !== null && current.partner === null
        if (specific && !partnerLeft) return failed.size === 0 ? specific.server : null
        const items = partnerLeft ? region.items.filter(choice => choice.mark !== 'ready') : region.items
        return pickInRegion(items, failed, deps.random)?.server ?? null
    }

    const { outcome, failed } = await runInRegion(next, attempt, signal)
    if (outcome.status === 'cancelled') return outcome
    if (outcome.status === 'failed') return { status: 'failed', message: outcome.error.message, failed }

    const { partner: linkedWith, server } = current
    if (!linkedWith || !server) {
        onChange({ phase: 'started' })
        return { status: 'finished' }
    }
    onChange({ phase: 'linking' })
    const link = await watchLink(deps, servers => linkConfirmed(servers, server.id, selfId, linkedWith), signal)
    if (link === 'cancelled') return { status: 'cancelled' }
    onChange(link === 'linked' ? { phase: 'linked', done: 4 } : { phase: 'started' })
    return { status: 'finished' }
}
