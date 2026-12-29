import { describe, expect, it } from 'vitest'
import { formatRush, RUSH_KIND_LABELS } from './rush'

describe('formatRush', () => {
    it('shows whole numbers with thousands separators', () => {
        expect(formatRush(19324.3)).toBe('19,324')
        expect(formatRush(4964.5)).toBe('4,965')
        expect(formatRush(1234567.8)).toBe('1,234,568')
        expect(formatRush(62.9)).toBe('63')
        expect(formatRush(0)).toBe('0')
    })

    it('keeps the sign of a loss, without a negative zero', () => {
        expect(formatRush(-1204.6)).toBe('-1,205')
        expect(formatRush(-0.3)).toBe('0')
    })

    it('shows a dash for a missing value', () => {
        expect(formatRush(null)).toBe('—')
        expect(formatRush(undefined)).toBe('—')
        expect(formatRush(Number.NaN)).toBe('—')
    })
})

describe('RUSH_KIND_LABELS', () => {
    it('names the three titles', () => {
        expect(RUSH_KIND_LABELS).toEqual({
            month: 'Rusher of the Month',
            rising: 'Rising Rusher of the Month',
            year: 'Rusher of the Year',
        })
    })
})
