import { describe, expect, it } from 'vitest'
import type { UserSummary } from '@/app/utils/api'
import { playtime, progressGroups } from './progressGroups'

const SUMMARY = {
    counts: { certified_caps: 1204, unique_maps: 310, uncapped_maps: 95, total_playtime_seconds: 3_725_000 },
    medals: { world_records: 3 },
    capItAll: { rank: 8, team_caps: 12 },
    rush: { rank: 12, rating: 4250.4, maps_counted: 200, firsts: 3, podiums: 9 },
} as UserSummary

const shown = (summary: UserSummary) => progressGroups(summary).map(({ title, stats }) => [title, ...stats.map(({ label, value }) => `${label} ${value}`)])

describe('progressGroups', () => {
    it('puts three facts under each heading', () => {
        expect(shown(SUMMARY)).toEqual([
            ['Rush', 'Rank #12', 'Rating 4,250', 'World Records 3'],
            ['Cap It All', 'Rank #8', 'Unique Maps 310', 'Uncapped Maps 95'],
            ['Activity', 'Certified Caps 1,204', 'Team Maps 12', 'Playtime 1,034h 43m'],
        ])
    })

    it('marks what the server did not answer', () => {
        const groups = progressGroups({ ...SUMMARY, rush: null, capItAll: null })
        expect(groups.flatMap(({ stats }) => stats).filter(({ unavailable }) => unavailable).map(({ label, value }) => [label, value])).toEqual([
            ['Rank', '—'], ['Rating', '—'], ['Rank', '—'], ['Team Maps', '—'],
        ])
    })

    it('shows a short playtime in minutes', () => {
        expect(playtime(2_640)).toBe('44m')
        expect(playtime(null)).toBe('0m')
    })
})
