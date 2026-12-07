import { describe, expect, it } from 'vitest'
import { pickJoke, type JokeTable } from './jokes'

const TABLE: JokeTable<{ caps: number }> = [
    { when: data => data.caps === 0, line: () => 'Not a single cap. Bold.' },
    { when: data => data.caps > 1000, line: data => `${data.caps} caps. Someone has to.` },
    { when: data => data.caps > 100, line: data => `${data.caps} caps and counting.` },
]

describe('pickJoke', () => {
    it('takes the first line whose condition holds', () => {
        expect(pickJoke(TABLE, { caps: 1500 })).toBe('1500 caps. Someone has to.')
        expect(pickJoke(TABLE, { caps: 0 })).toBe('Not a single cap. Bold.')
    })

    it('shows no line when no condition holds', () => {
        expect(pickJoke(TABLE, { caps: 12 })).toBeNull()
        expect(pickJoke([], { caps: 12 })).toBeNull()
    })
})
