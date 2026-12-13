import { useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from '@/app/components/ui/modal'
import { capabilities, fetchGatewayServers } from '@/app/platform'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import {
    createNonceSource, friendServerOf, playChoices, playSteps, preselectedChoice, type PlayTarget,
} from '@/app/utils/playTogether'
import { abortableSleep, runPlayTogether, type FlowDeps, type FlowErrorKind } from '@/app/utils/playTogetherFlow'
import type { Server } from '@/app/utils/server-utils'
import { createHold, readHold } from '@/app/utils/syncHolds'
import { PlayWithBody, PlayWithFooter, type PlayWithPhase } from './PlayWithView'
import { WATCH_MESSAGES, isGameOpen, launchPlayer, pingMissing, spectate } from './playWithGame'
import { playWith, usePlayWith, type PlayWithRequest } from './playWithState'

const nextNonce = createNonceSource()

const PICK_AGAIN: readonly FlowErrorKind[] = ['taken', 'offline', 'unknown_map', 'timeout']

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

function PlayWithDialog({ request, accessToken }: { request: PlayWithRequest; accessToken: string }) {
    const sync = useSyncMe(accessToken)
    const { servers, loading, listFailed } = useFreshServers(request.servers)
    const [picked, setPicked] = useState<string | null>(null)
    const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
    const [showAll, setShowAll] = useState(false)
    const [phase, setPhase] = useState<PlayWithPhase>('pick')
    const [done, setDone] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const [chosen, setChosen] = useState<Server | null>(null)
    const [gameOpen, setGameOpen] = useState(false)
    const controller = useRef<AbortController | null>(null)

    useEffect(() => () => controller.current?.abort(), [])

    const target: PlayTarget = request.target
    const theirs = friendServerOf(servers, target)
    const mapName = theirs?.map_name ?? target.mapName
    const friend = sync.data?.friends.some(f => f.id === target.id) ?? false
    const choices = useMemo(() => playChoices(servers, theirs, mapName), [servers, theirs, mapName])
    const pickedChoice = choices.find(choice => choice.server.id === picked && !failed.has(picked))
    const selected = pickedChoice ?? preselectedChoice(choices, failed)

    const close = () => {
        controller.current?.abort()
        playWith.close()
    }

    const play = () => {
        if (!selected) return
        const server = selected.server
        const run = new AbortController()
        controller.current?.abort()
        controller.current = run
        setChosen(server)
        setPhase('running')
        setDone(0)
        setError(null)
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
        void runPlayTogether(deps, { server, target: { ...target, mapName } }, setDone, run.signal).then(outcome => {
            if (outcome.status === 'cancelled' || run.signal.aborted) return
            if (outcome.status === 'started') {
                setPhase('started')
                return
            }
            setPhase('pick')
            setError(outcome.error.message)
            if (PICK_AGAIN.includes(outcome.error.kind)) {
                setFailed(prev => new Set(prev).add(server.id))
                setPicked(null)
            }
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
                    canPlay={selected !== null}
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
                friend={friend}
                loading={loading}
                choices={choices}
                showAll={showAll}
                selectedId={selected?.server.id ?? null}
                phase={phase}
                steps={chosen ? playSteps({ server: chosen, mapName, name: target.name, friend, gameOpen }) : []}
                done={done}
                error={error ?? (listFailed && servers.length === 0 ? WATCH_MESSAGES.noList : null)}
                showPing={capabilities.ping}
                onSelect={setPicked}
                onShowAll={() => setShowAll(true)}
            />
        </Modal>
    )
}

export function PlayWithModal({ accessToken }: { accessToken: string }) {
    const request = usePlayWith()
    if (!request) return null
    return <PlayWithDialog key={request.id} request={request} accessToken={accessToken} />
}

export default PlayWithModal
