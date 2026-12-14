import { describe, expect, it, vi } from 'vitest'
import { SYNC_ME_MESSAGES, SyncMeError } from '@/app/utils/syncMe'
import { ASK_MESSAGES, type AskStart, type AskState } from '@/app/utils/syncAsks'
import { FLOW_MESSAGES } from '@/app/utils/playTogetherFlow'
import { ASK_POLL_MS, ASK_WAIT_MS, askLines, runAsk, type AskDeps } from './askToPlayFlow'

const ASK = '0123456789abcdef'

function fakeDeps({
    start = { ask: ASK, state: 'waiting' } as AskStart | Error,
    reads = [] as (AskState | Error)[],
    onRead = (_count: number) => {},
} = {}) {
    let clock = 0
    let count = 0
    const sleeps: number[] = []
    const deps: AskDeps = {
        createAsk: vi.fn(async () => {
            if (start instanceof Error) throw start
            return start
        }),
        readAsk: vi.fn(async () => {
            count += 1
            onRead(count)
            const next = reads.length > 1 ? reads.shift()! : reads[0] ?? 'waiting'
            if (next instanceof Error) throw next
            return next
        }),
        cancelAsk: vi.fn(async () => {}),
        sleep: vi.fn(async (ms: number) => {
            sleeps.push(ms)
            clock += ms
        }),
        now: () => clock,
    }
    return { deps, sleeps }
}

async function run(deps: AskDeps, signal = new AbortController().signal) {
    const waiting = vi.fn()
    const outcome = await runAsk(deps, '42', waiting, signal)
    return { outcome, waiting }
}

describe('asking to play', () => {
    it('asks the target, waits, and goes on when they accept', async () => {
        const { deps, sleeps } = fakeDeps({ reads: ['waiting', 'waiting', 'accepted'] })
        const { outcome, waiting } = await run(deps)
        expect(outcome).toEqual({ status: 'accepted' })
        expect(deps.createAsk).toHaveBeenCalledWith('42')
        expect(waiting).toHaveBeenCalledTimes(1)
        expect(deps.readAsk).toHaveBeenCalledTimes(3)
        expect(deps.readAsk).toHaveBeenCalledWith(ASK, expect.any(AbortSignal))
        expect(sleeps).toEqual([ASK_POLL_MS, ASK_POLL_MS, ASK_POLL_MS])
        expect(ASK_POLL_MS).toBe(2000)
        expect(deps.cancelAsk).not.toHaveBeenCalled()
    })

    it.each(['declined', 'expired'] as const)('says they cannot play when the ask is %s', async state => {
        const { deps } = fakeDeps({ reads: ['waiting', state] })
        const { outcome, waiting } = await run(deps)
        expect(outcome).toEqual({ status: 'declined' })
        expect(waiting).toHaveBeenCalledTimes(1)
        expect(deps.cancelAsk).not.toHaveBeenCalled()
    })

    it('skips the waiting when they accept at once', async () => {
        const { deps } = fakeDeps({ start: { ask: ASK, state: 'accepted' } })
        const { outcome, waiting } = await run(deps)
        expect(outcome).toEqual({ status: 'accepted' })
        expect(waiting).not.toHaveBeenCalled()
        expect(deps.readAsk).not.toHaveBeenCalled()
    })

    it('says they cannot play when the ask is declined at once', async () => {
        const { deps } = fakeDeps({ start: { ask: ASK, state: 'declined' } })
        const { outcome, waiting } = await run(deps)
        expect(outcome).toEqual({ status: 'declined' })
        expect(waiting).not.toHaveBeenCalled()
        expect(deps.readAsk).not.toHaveBeenCalled()
    })

    it('reads an ask that is gone while waiting as they cannot play', async () => {
        const { deps } = fakeDeps({ reads: [new SyncMeError(404, ASK_MESSAGES.offline)] })
        expect((await run(deps)).outcome).toEqual({ status: 'declined' })
        expect(deps.cancelAsk).not.toHaveBeenCalled()
    })

    it('stops after two minutes, cancels the ask, and says they cannot play', async () => {
        const { deps, sleeps } = fakeDeps()
        expect((await run(deps)).outcome).toEqual({ status: 'declined' })
        expect(ASK_WAIT_MS).toBe(120_000)
        expect(sleeps).toHaveLength(ASK_WAIT_MS / ASK_POLL_MS)
        expect(deps.cancelAsk).toHaveBeenCalledWith(ASK)
    })

    it('keeps waiting through a network blip', async () => {
        const { deps } = fakeDeps({ reads: [new TypeError('Failed to fetch'), 'accepted'] })
        expect((await run(deps)).outcome).toEqual({ status: 'accepted' })
        expect(deps.readAsk).toHaveBeenCalledTimes(2)
    })

    it.each([
        [429, SYNC_ME_MESSAGES.busy],
        [503, SYNC_ME_MESSAGES.unavailable],
        [401, SYNC_ME_MESSAGES.signedOut],
    ])('stops on a %i while waiting, cancels the ask, and shows the message', async (status, message) => {
        const { deps } = fakeDeps({ reads: [new SyncMeError(status, message)] })
        expect((await run(deps)).outcome).toEqual({ status: 'failed', message })
        expect(deps.cancelAsk).toHaveBeenCalledWith(ASK)
    })

    it.each([
        [new SyncMeError(404, ASK_MESSAGES.offline), ASK_MESSAGES.offline],
        [new SyncMeError(400, SYNC_ME_MESSAGES.invalid), SYNC_ME_MESSAGES.invalid],
        [new SyncMeError(429, SYNC_ME_MESSAGES.busy), SYNC_ME_MESSAGES.busy],
        [new SyncMeError(503, SYNC_ME_MESSAGES.unavailable), SYNC_ME_MESSAGES.unavailable],
        [new SyncMeError(202, ASK_MESSAGES.unreadable), ASK_MESSAGES.unreadable],
        [new TypeError('Failed to fetch'), FLOW_MESSAGES.unreachable],
    ])('shows a refused ask in place: %s', async (error, message) => {
        const { deps } = fakeDeps({ start: error })
        const { outcome, waiting } = await run(deps)
        expect(outcome).toEqual({ status: 'failed', message })
        expect(waiting).not.toHaveBeenCalled()
        expect(deps.cancelAsk).not.toHaveBeenCalled()
    })
})

describe('cancelling an ask', () => {
    it('stops polling and deletes the ask when the dialog closes while waiting', async () => {
        const controller = new AbortController()
        const { deps } = fakeDeps({ onRead: count => count === 2 && controller.abort() })
        const { outcome } = await run(deps, controller.signal)
        expect(outcome).toEqual({ status: 'cancelled' })
        expect(deps.readAsk).toHaveBeenCalledTimes(2)
        expect(deps.cancelAsk).toHaveBeenCalledTimes(1)
        expect(deps.cancelAsk).toHaveBeenCalledWith(ASK)
    })

    it('stops at the next sleep when cancelled between reads', async () => {
        const controller = new AbortController()
        const { deps } = fakeDeps()
        deps.sleep = vi.fn(async () => controller.abort())
        expect((await run(deps, controller.signal)).outcome).toEqual({ status: 'cancelled' })
        expect(deps.readAsk).not.toHaveBeenCalled()
        expect(deps.cancelAsk).toHaveBeenCalledWith(ASK)
    })

    it('deletes an ask that lands after the dialog closed', async () => {
        const controller = new AbortController()
        const { deps } = fakeDeps()
        deps.createAsk = vi.fn(async () => {
            controller.abort()
            return { ask: ASK, state: 'waiting' as const }
        })
        const { outcome, waiting } = await run(deps, controller.signal)
        expect(outcome).toEqual({ status: 'cancelled' })
        expect(waiting).not.toHaveBeenCalled()
        expect(deps.cancelAsk).toHaveBeenCalledWith(ASK)
    })

    it('has nothing to delete when the ask was already answered', async () => {
        const controller = new AbortController()
        const { deps } = fakeDeps({ start: { ask: ASK, state: 'accepted' } })
        deps.createAsk = vi.fn(async () => {
            controller.abort()
            return { ask: ASK, state: 'accepted' as const }
        })
        expect((await run(deps, controller.signal)).outcome).toEqual({ status: 'cancelled' })
        expect(deps.cancelAsk).not.toHaveBeenCalled()
    })

    it('ignores a failed delete', async () => {
        const controller = new AbortController()
        const { deps } = fakeDeps({ onRead: () => controller.abort() })
        deps.cancelAsk = vi.fn(async () => {
            throw new SyncMeError(503, SYNC_ME_MESSAGES.unavailable)
        })
        expect((await run(deps, controller.signal)).outcome).toEqual({ status: 'cancelled' })
    })
})

describe('the ask lines', () => {
    it('name the player while sending and when they cannot play', () => {
        expect(askLines.asking('Ann')).toBe('Asking Ann…')
        expect(askLines.cannot('Ann')).toBe("Ann can't play right now.")
    })

    it('say where the request went and when they see it while it waits', () => {
        expect(askLines.asked).toBe('The player has been sent your join request. They will be given the message at their next death. Please wait…')
    })

    it('have no semicolons', () => {
        for (const line of [askLines.asking('Ann'), askLines.asked, askLines.cannot('Ann')]) expect(line).not.toContain(';')
    })
})
