import { describe, expect, it } from 'vitest'
import { gameIpcSchema } from './game-schema'

const launch = gameIpcSchema.launchGame.args
const joinRunning = gameIpcSchema.joinRunningGame.args

describe('the join option over IPC', () => {
    it('carries a friend id and a nonce, or nothing', () => {
        expect(launch.safeParse(['203.0.113.10', 7777, '123456789012345678-4821']).success).toBe(true)
        expect(launch.safeParse(['203.0.113.10', 7777, null]).success).toBe(true)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, false, '123-1']).success).toBe(true)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, true, null]).success).toBe(true)
    })

    it.each(['123', '123-48?Class=x', '0-1', '123-1234567890', ' 123-4'])('refuses %j', value => {
        expect(launch.safeParse(['203.0.113.10', 7777, value]).success).toBe(false)
        expect(joinRunning.safeParse(['203.0.113.10', 7777, false, value]).success).toBe(false)
    })
})
