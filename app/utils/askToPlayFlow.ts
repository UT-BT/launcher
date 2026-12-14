import { FLOW_MESSAGES } from '@/app/utils/playTogetherFlow'
import { SyncMeError } from '@/app/utils/syncMe'
import type { AskStart, AskState } from '@/app/utils/syncAsks'

export const ASK_POLL_MS = 2000
export const ASK_WAIT_MS = 120_000

export const askLines = {
    asking: (name: string) => `Asking ${name}…`,
    asked: 'The player has been sent your join request. They will be given the message at their next death. Please wait…',
    cannot: (name: string) => `${name} can't play right now.`,
} as const

export type AskOutcome =
    | { status: 'accepted' }
    | { status: 'declined' }
    | { status: 'failed'; message: string }
    | { status: 'cancelled' }

export interface AskDeps {
    createAsk: (target: string) => Promise<AskStart>
    readAsk: (ask: string, signal: AbortSignal) => Promise<AskState>
    cancelAsk: (ask: string) => Promise<void>
    sleep: (ms: number, signal: AbortSignal) => Promise<void>
    now: () => number
}

const ACCEPTED: AskOutcome = { status: 'accepted' }
const DECLINED: AskOutcome = { status: 'declined' }
const CANCELLED: AskOutcome = { status: 'cancelled' }

const failed = (error: unknown): AskOutcome =>
    ({ status: 'failed', message: error instanceof SyncMeError ? error.message : FLOW_MESSAGES.unreachable })

interface Waited {
    outcome: AskOutcome
    open: boolean
}

const closed = (outcome: AskOutcome): Waited => ({ outcome, open: false })
const stillOpen = (outcome: AskOutcome): Waited => ({ outcome, open: true })

async function waitForAnswer(deps: AskDeps, ask: string, signal: AbortSignal): Promise<Waited> {
    const started = deps.now()
    while (deps.now() - started < ASK_WAIT_MS) {
        await deps.sleep(ASK_POLL_MS, signal)
        if (signal.aborted) return stillOpen(CANCELLED)
        let state: AskState
        try {
            state = await deps.readAsk(ask, signal)
        } catch (error) {
            if (signal.aborted) return stillOpen(CANCELLED)
            if (!(error instanceof SyncMeError)) continue
            return error.status === 404 ? closed(DECLINED) : stillOpen(failed(error))
        }
        if (signal.aborted) return stillOpen(CANCELLED)
        if (state === 'accepted') return closed(ACCEPTED)
        if (state !== 'waiting') return closed(DECLINED)
    }
    return stillOpen(DECLINED)
}

export async function runAsk(
    deps: AskDeps,
    target: string,
    onWaiting: () => void,
    signal: AbortSignal,
): Promise<AskOutcome> {
    let start: AskStart
    try {
        start = await deps.createAsk(target)
    } catch (error) {
        return signal.aborted ? CANCELLED : failed(error)
    }
    const withdraw = () => {
        void deps.cancelAsk(start.ask).catch(() => undefined)
    }
    if (signal.aborted) {
        if (start.state === 'waiting') withdraw()
        return CANCELLED
    }
    if (start.state === 'accepted') return ACCEPTED
    if (start.state === 'declined') return DECLINED

    onWaiting()
    const { outcome, open } = await waitForAnswer(deps, start.ask, signal)
    if (open) withdraw()
    return outcome
}
