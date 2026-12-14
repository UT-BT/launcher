import { useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from '@/app/components/ui/modal'
import { capabilities, fetchGatewayServers } from '@/app/platform'
import { useRegionPicker } from '@/app/hooks/useRegionPicker'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { runAsk, type AskDeps } from '@/app/utils/askToPlayFlow'
import {
    createNonceSource, friendServerOf, linkConfirmed, pickInRegion, playChoices, playSteps, retryLine, type PlayLink, type PlayTarget,
} from '@/app/utils/playTogether'
import {
    abortableSleep, runInRegion, runPlayTogether, watchLink, type FlowDeps, type FlowOutcome, type LinkDeps,
} from '@/app/utils/playTogetherFlow'
import type { Server } from '@/app/utils/server-utils'
import { cancelAsk, createAsk, readAsk } from '@/app/utils/syncAsks'
import { createHold, readHold } from '@/app/utils/syncHolds'
import { PlayWithBody, PlayWithFooter, type PlayWithPhase } from './PlayWithView'
import { WATCH_MESSAGES, isGameOpen, launchPlayer, pingMissing, spectate } from './playWithGame'
import { playWith, usePlayWith, type PlayWithRequest } from './playWithState'

const nextNonce = createNonceSource()

function withPings(servers: Server[], pings: ReadonlyMap<string, number>): Server[] {
    return servers.map(server => {
        const ping = pings.get(server.ip)
        return ping === undefined || server.ping !== undefined ? server : { ...server, ping }
    })
}

function useFreshServers(seed: Server[] | null) {
    const [servers, setServers] = useState<Server[]>(seed ?? [])
    const [loading, setLoading] = useState(true)
    const [listFailed, setListFailed] = useState(false)

    useEffect(() => {
        let alive = true
        const known = new Map((seed ?? []).flatMap(server => server.ping === undefined ? [] : [[server.ip, server.ping] as const]))
        void fetchGatewayServers()
            .then(fresh => {
                if (!alive) return
                const listed = withPings(fresh, known)
                setServers(listed)
                return pingMissing(listed, pings => setServers(prev => withPings(prev, pings)), () => alive)
            })
            .catch(() => {
                if (alive) setListFailed(true)
            })
            .finally(() => {
                if (alive) setLoading(false)
            })
        return () => {
            alive = false
        }
    }, [seed])

    return { servers, loading, listFailed }
}

const STEP_COUNT = 4

const linkDeps: LinkDeps = { readServers: fetchGatewayServers, sleep: abortableSleep, now: Date.now }

function PlayWithDialog({ request, accessToken, selfId }: { request: PlayWithRequest; accessToken: string; selfId: string | null }) {
    const sync = useSyncMe(accessToken)
    const { servers, loading, listFailed } = useFreshServers(request.servers)
    const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
    const [retry, setRetry] = useState<string | null>(null)
    const [phase, setPhase] = useState<PlayWithPhase>(request.ask ? 'sending' : 'pick')
    const [accepted, setAccepted] = useState(false)
    const [askToken] = useState(accessToken)
    const [done, setDone] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const [chosen, setChosen] = useState<Server | null>(null)
    const [gameOpen, setGameOpen] = useState(false)
    const controller = useRef<AbortController | null>(null)

    useEffect(() => () => controller.current?.abort(), [])

    const target: PlayTarget = request.target

    useEffect(() => {
        if (!request.ask) return undefined
        const run = new AbortController()
        controller.current = run
        const deps: AskDeps = {
            createAsk: id => createAsk(askToken, id),
            readAsk: (ask, signal) => readAsk(askToken, ask, signal),
            cancelAsk: ask => cancelAsk(askToken, ask),
            sleep: abortableSleep,
            now: Date.now,
        }
        const waiting = () => {
            if (!run.signal.aborted) setPhase('asking')
        }
        const send = () => void runAsk(deps, request.target.id, waiting, run.signal).then(outcome => {
            if (outcome.status === 'cancelled' || run.signal.aborted) return
            if (outcome.status === 'accepted') {
                setAccepted(true)
                setPhase('pick')
            } else if (outcome.status === 'declined') {
                setPhase('cannot')
            } else {
                setError(outcome.message)
                setPhase('askFailed')
            }
        })
        const pending = setTimeout(send, 0)
        return () => {
            clearTimeout(pending)
            run.abort()
        }
    }, [request.ask, request.target.id, askToken])

    const theirs = friendServerOf(servers, target)
    const mapName = theirs?.map_name ?? target.mapName
    const friend = sync.data?.friends.some(f => f.id === target.id) ?? false
    const open = sync.data?.joinable.some(entry => entry.id === target.id && entry.answer === 'play') ?? false
    const link: PlayLink = friend ? 'friend' : accepted ? 'accepted' : open ? 'open' : 'ask'
    const choices = useMemo(() => playChoices(servers, theirs, mapName), [servers, theirs, mapName])
    const picker = useRegionPicker(choices, failed)
    const region = picker.region
    const specific = picker.mode === 'server' ? picker.server : null
    const canPlay = picker.mode === 'server' ? specific !== null : region !== null

    const close = () => {
        controller.current?.abort()
        playWith.close()
    }

    const play = () => {
        if (!region || (picker.mode === 'server' && !specific)) return
        const run = new AbortController()
        controller.current?.abort()
        controller.current = run
        setPhase('running')
        setError(null)
        setRetry(null)
        setGameOpen(false)
        void isGameOpen().then(open => {
            if (!run.signal.aborted) setGameOpen(open)
        })
        const deps: FlowDeps = {
            createHold: (hold, signal) => createHold(accessToken, hold, signal),
            readHold: (hold, signal) => readHold(accessToken, hold, signal),
            launch: launchPlayer,
            sleep: abortableSleep,
            now: Date.now,
            nonce: nextNonce,
        }
        const linkTarget = { ...target, mapName }
        let current: Server | null = null
        const attempt = (server: Server, tryNumber: number): Promise<FlowOutcome> => {
            current = server
            setChosen(server)
            setDone(0)
            setRetry(tryNumber > 1 ? retryLine(region.name) : null)
            return runPlayTogether(deps, { server, target: linkTarget }, setDone, run.signal)
        }
        const next = specific
            ? (failedHere: ReadonlySet<string>) => failedHere.size === 0 ? specific.server : null
            : (failedHere: ReadonlySet<string>) => pickInRegion(region.items, failedHere, Math.random)?.server ?? null
        void runInRegion(next, attempt, run.signal).then(({ outcome, failed: failedHere }) => {
            if (outcome.status === 'cancelled' || run.signal.aborted) return
            const server = current
            if (outcome.status === 'started' && server) {
                setPhase('linking')
                void watchLink(linkDeps, list => linkConfirmed(list, server.id, selfId, linkTarget), run.signal).then(watched => {
                    if (watched === 'cancelled' || run.signal.aborted) return
                    if (watched === 'timeout') {
                        setPhase('started')
                        return
                    }
                    setDone(STEP_COUNT)
                    setPhase('linked')
                })
                return
            }
            setPhase('pick')
            setRetry(null)
            if (outcome.status === 'failed') setError(outcome.error.message)
            if (failedHere.size > 0) setFailed(prev => new Set([...prev, ...failedHere]))
        })
    }

    const watch = () => {
        if (!theirs) return
        setError(null)
        void spectate(theirs).then(message => {
            if (message) setError(message)
            else playWith.close()
        })
    }

    return (
        <Modal
            isOpen
            onClose={close}
            title={`Play with ${target.name}`}
            className="w-[95%] sm:w-[30rem] max-w-lg"
            offsetSidebar
            closeOnBackdrop={phase !== 'running'}
            footer={(
                <PlayWithFooter
                    name={target.name}
                    phase={phase}
                    canPlay={canPlay}
                    canWatch={theirs !== null}
                    onWatch={watch}
                    onCancel={close}
                    onPlay={play}
                />
            )}
        >
            <PlayWithBody
                target={target}
                mapName={mapName}
                link={link}
                loading={loading}
                picker={picker}
                phase={phase}
                steps={chosen ? playSteps({ server: chosen, mapName, gameOpen }) : []}
                done={done}
                error={error ?? (listFailed && servers.length === 0 ? WATCH_MESSAGES.noList : null)}
                retry={retry}
                showPing={capabilities.ping}
            />
        </Modal>
    )
}

export function PlayWithModal({ accessToken, selfId }: { accessToken: string; selfId: string | null }) {
    const request = usePlayWith()
    if (!request) return null
    return <PlayWithDialog key={request.id} request={request} accessToken={accessToken} selfId={selfId} />
}

export default PlayWithModal
