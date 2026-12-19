import { describe, expect, it } from 'vitest'
import { gameIpcSchema } from './game-schema'

const launch = gameIpcSchema.launchGame.args
const joinRunning = gameIpcSchema.joinRunningGame.args

describe('the join option over IPC', () => {
    it('carries a friend id and a nonce, or nothing', () => {
        expect(launch.safeParse(['203.0.113.10', 7777, '123456789012345678-4821', null, null]).success).toBe(true)
        expect(launch.safeParse(['203.0.113.10', 7777, null, null, null]).success).toBe(true)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, false, '123-1', null, null]).success).toBe(true)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, true, null, null, null]).success).toBe(true)
    })

    it.each(['123', '123-48?Class=x', '0-1', '123-1234567890', ' 123-4'])('refuses %j', value => {
        expect(launch.safeParse(['203.0.113.10', 7777, value, null, null]).success).toBe(false)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, false, value, null, null]).success).toBe(false)
    })
})

describe('the hold option over IPC', () => {
    it('carries a hold id next to the join option, or nothing', () => {
        expect(launch.safeParse(['203.0.113.10', 7777, '123-4821', '0123456789abcdef', null]).success).toBe(true)
        expect(launch.safeParse(['203.0.113.10', 7777, null, null, null]).success).toBe(true)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, false, '123-4821', '0123456789abcdef', null]).success).toBe(true)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, true, null, null, null]).success).toBe(true)
    })

    it.each(['0123456789abcde', '0123456789ABCDEF', '0123456789abcdef?Class=x', ' 0123456789abcdef', '123-4821'])('refuses %j', value => {
        expect(launch.safeParse(['203.0.113.10', 7777, '123-4821', value, null]).success).toBe(false)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, false, '123-4821', value, null]).success).toBe(false)
    })
})

describe('the follow option over IPC', () => {
    it('carries an account id, or nothing', () => {
        expect(launch.safeParse(['203.0.113.10', 7777, null, null, '123456789012345678']).success).toBe(true)
        expect(launch.safeParse(['203.0.113.10', 7777, null, null, '1234567890123456789012345']).success).toBe(true)
        expect(launch.safeParse(['203.0.113.10', 7777, null, null, null]).success).toBe(true)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, true, null, null, '123456789012345678']).success).toBe(true)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, true, null, null, null]).success).toBe(true)
    })

    it.each(['', 'abc', '-1', '1.5', '12345678901234567890123456', '123?UTBTSpectator=True', ' 123', '123 '])('refuses %j', value => {
        expect(launch.safeParse(['203.0.113.10', 7777, null, null, value]).success).toBe(false)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, true, null, null, value]).success).toBe(false)
    })
})
