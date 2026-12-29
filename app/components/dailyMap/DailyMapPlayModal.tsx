import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Play } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { Modal } from '@/app/components/ui/modal'
import { ErrorLine, Header, Steps } from '@/app/components/friends/PlayWithView'
import { WATCH_MESSAGES, isGameOpen, launchPlayer } from '@/app/components/friends/playWithGame'
import { RegionPicker } from '@/app/components/shared/RegionPicker'
import { useFreshServers } from '@/app/hooks/useFreshServers'
import { useRegionPicker } from '@/app/hooks/useRegionPicker'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { capabilities, fetchGatewayServers } from '@/app/platform'
import {
    DAILY_PLAY_LINES, FINDING_STEPS, dailyMapChoices, dailyMapPartner, dailyMapRegion, dailyMapSteps, partnerLeftLine, playWithName, runDailyMapPlay,
    type DailyMapViewerOnMap, type DailyPlayDeps, type DailyPlayRequest, type DailyPlayRun,
} from '@/app/utils/dailyMapPlay'
import { JOIN_EMPTY_LINES } from '@/app/utils/joinEmpty'
import { PLAY_LINES, choiceLine, createNonceSource, type PlayTarget } from '@/app/utils/playTogether'
import { abortableSleep } from '@/app/utils/playTogetherFlow'
import { createHold, readHold } from '@/app/utils/syncHolds'
import { fetchSyncMe } from '@/app/utils/syncMe'

export interface DailyMapPlayRequest {
    viewer: DailyMapViewerOnMap
    partner: PlayTarget | null
    start: 'now' | 'pick'
}

interface DailyMapPlayModalProps {
    request: DailyMapPlayRequest
    accessToken: string
    onClose: () => void
}

const nextNonce = createNonceSource()

function playDeps(accessToken: string): DailyPlayDeps {
    return {
        createHold: (hold, signal) => createHold(accessToken, hold, signal),
        readHold: (hold, signal) => readHold(accessToken, hold, signal),
        readSync: signal => fetchSyncMe(accessToken, signal),
        readServers: fetchGatewayServers,
        launch: launchPlayer,
        sleep: abortableSleep,
        now: Date.now,
        nonce: nextNonce,
        random: Math.random,
    }
}

function DailyMapPlayDialog({ request, accessToken, onClose, onReload }: DailyMapPlayModalProps & { onReload: () => void }) {
    const { viewer, partner: wanted } = request
    const { mapName } = viewer
    const sync = useSyncMe(accessToken)
    const { servers, loading, listFailed } = useFreshServers(null)
    const [view, setView] = useState<'finding' | 'pick' | 'run'>(request.start === 'now' ? 'finding' : 'pick')
    const [run, setRun] = useState<Partial<DailyPlayRun>>({})
    const [gameOpen, setGameOpen] = useState(false)
    const [left, setLeft] = useState(false)
    const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
    const [error, setError] = useState<string | null>(null)
    const controller = useRef<AbortController | null>(null)

    useEffect(() => () => controller.current?.abort(), [])

    const listed = servers.length > 0
    const available = useMemo(() => {
        if (!wanted || left) return null
        return listed ? dailyMapPartner(servers, sync.data, viewer, wanted.id) : wanted
    }, [wanted, left, listed, servers, sync.data, viewer])
    const partner = view === 'run' ? run.partner ?? null : available
    const choices = useMemo(() => dailyMapChoices(servers, available, mapName), [servers, available, mapName])
    const picker = useRegionPicker(choices, failed)
    const closest = dailyMapRegion(picker.regions)

    const play = useCallback((region: DailyPlayRequest['region'], specific: DailyPlayRequest['specific']) => {
        const running = new AbortController()
        const { signal } = running
        controller.current = running
        const change = (next: Partial<DailyPlayRun>) => {
            if (signal.aborted) return
            setRun(prev => ({ ...prev, ...next }))
            if (next.partner === null) setLeft(true)
        }
        setRun({ partner: available })
        setView('run')
        setError(null)
        setGameOpen(false)
        void isGameOpen().then(open => {
            if (!signal.aborted) setGameOpen(open)
        })
        void runDailyMapPlay(playDeps(accessToken), { viewer, partner: available, region, specific }, change, signal).then(result => {
            if (result.status !== 'failed' || signal.aborted) return
            setError(result.message)
            setFailed(prev => new Set([...prev, ...result.failed]))
            setView('pick')
        })
    }, [accessToken, available, viewer])

    useEffect(() => {
        if (view !== 'finding' || loading) return
        if (closest) play(closest, null)
        else setView('pick')
    }, [view, loading, closest, play])

    const over = view === 'run' && (run.phase === 'linking' || run.phase === 'linked' || run.phase === 'started')
    const empty = view === 'pick' && !loading && picker.regions.length === 0
    const specific = picker.mode === 'server' ? picker.server : null
    const ready = picker.region !== null && (picker.mode === 'region' || specific !== null)
    const chosen = view === 'run' ? run.server : undefined
    const pickNote = request.start === 'now' && !error && !closest && picker.regions.length > 0

    return (
        <Modal
            isOpen
            onClose={onClose}
            title={partner ? playWithName(partner) : DAILY_PLAY_LINES.title}
            className="w-[95%] sm:w-[30rem] max-w-lg"
            offsetSidebar
            closeOnBackdrop={view === 'pick' || over}
            footer={(
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/50 p-4">
                    {over
                        ? <Button onClick={onClose} className="touch:min-h-11">Close</Button>
                        : <Button variant="ghost" onClick={onClose} className="touch:min-h-11">Cancel</Button>}
                    {empty && <Button onClick={onReload} className="touch:min-h-11">{DAILY_PLAY_LINES.again}</Button>}
                    {view === 'pick' && !empty && (
                        <Button onClick={() => { if (picker.region) play(picker.region, specific) }} disabled={!ready} className="min-w-0 max-w-full shrink touch:min-h-11">
                            <Play aria-hidden className="fill-current" />
                            <span className="truncate">{playWithName(partner)}</span>
                        </Button>
                    )}
                </div>
            )}
        >
            <div className="space-y-4" data-daily-map-play-dialog={view}>
                <Header mapName={mapName} line={partner ? PLAY_LINES.ownServer : DAILY_PLAY_LINES.alone} />
                {wanted && !partner && <p role="status" className="text-sm text-muted-foreground" data-daily-map-play-alone>{partnerLeftLine(wanted.name)}</p>}
                {error && <ErrorLine error={error} />}
                {view === 'finding' && <Steps steps={FINDING_STEPS} done={0} phase="running" retry={null} />}
                {chosen && (
                    <Steps
                        steps={dailyMapSteps({ server: chosen, mapName, gameOpen, linked: partner !== null })}
                        done={run.done ?? 0}
                        phase={partner ? run.phase ?? 'running' : 'running'}
                        retry={over ? null : run.retry ?? null}
                    />
                )}
                {view === 'run' && run.phase === 'started' && !partner && (
                    <p role="status" className="text-sm font-semibold text-emerald-300" data-daily-map-play-started>{DAILY_PLAY_LINES.started}</p>
                )}
                {pickNote && <p className="text-sm text-muted-foreground">{DAILY_PLAY_LINES.noPing}</p>}
                {empty && !error && (listFailed
                    ? <ErrorLine error={WATCH_MESSAGES.noList} />
                    : <p className="text-sm text-muted-foreground" data-daily-map-play-none>{JOIN_EMPTY_LINES.none}</p>)}
                {view === 'pick' && loading && picker.regions.length === 0 && (
                    <div className="space-y-1 animate-pulse" aria-busy="true">
                        <div className="h-11 rounded-lg bg-hairline/5" />
                        <div className="h-11 rounded-lg bg-hairline/5" />
                        <div className="h-11 rounded-lg bg-hairline/5" />
                    </div>
                )}
                {view === 'pick' && picker.regions.length > 0 && (
                    <RegionPicker
                        picker={picker}
                        name="daily-map-play"
                        showPing={capabilities.ping}
                        renderLine={choice => <span className="text-muted-foreground">{choiceLine(choice, mapName)}</span>}
                    />
                )}
            </div>
        </Modal>
    )
}

export function DailyMapPlayModal(props: DailyMapPlayModalProps) {
    const [attempt, setAttempt] = useState(0)
    return <DailyMapPlayDialog key={attempt} {...props} onReload={() => setAttempt(count => count + 1)} />
}

export default DailyMapPlayModal
