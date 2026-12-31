import { describe, expect, it } from 'vitest'
import type { AchievementDefinition, AchievementProgress } from '@/app/utils/api'
import { dailyMapFixture } from '@/app/utils/fixtures/dailyMapFixtures'
import { asksForRating, createRatedMaps, nextCriticTitle } from './ratingPromptView'

const TIERS = [
    { level: 1, threshold: 50, name: 'First Title' },
    { level: 2, threshold: 250, name: 'Second Title' },
    { level: 3, threshold: 2000, name: 'Last Title' },
]

const CRITIC: AchievementDefinition = {
    code: 'map_critic',
    name: 'Map Critic',
    description: '',
    metric: 'map_review_count',
    icon: 'Star',
    goal: 'Write {n} map reviews',
    tiers: TIERS.map(({ level, threshold, name }) => ({
        level,
        threshold,
        grants_title_id: level,
        title: { id: level, name, rarity: level, color_r: 1, color_g: 2, color_b: 3 },
    })),
}

const OTHER: AchievementDefinition = { ...CRITIC, code: 'other', tiers: [{ ...CRITIC.tiers[0], threshold: 250 }] }

function progress(current_value: number, next_threshold: number | null, code = 'map_critic'): AchievementProgress {
    return {
        code,
        current_value,
        next_threshold,
        current_tier: 0,
        current_level: 1,
        max_threshold: 2000,
        percent_to_next: 0,
        unlocked: true,
        maxed: next_threshold === null,
        unlocked_tiers: [],
    }
}

function next(...items: AchievementProgress[]) {
    const view = nextCriticTitle([OTHER, CRITIC], items)
    return view && [view.text, view.title.name]
}

describe('nextCriticTitle', () => {
    it('counts the reviews to the next title and names it', () => {
        expect(next(progress(9, 250, 'other'), progress(247, 250))).toEqual(['3 more reviews to the next title', 'Second Title'])
        expect(next(progress(0, 50))).toEqual(['50 more reviews to the next title', 'First Title'])
        expect(next(progress(250, 2000))).toEqual(['1,750 more reviews to the next title', 'Last Title'])
    })

    it('keeps the rarity of the title inside the range the styles know', () => {
        const rare = { ...CRITIC, tiers: CRITIC.tiers.map(tier => ({ ...tier, title: { ...tier.title!, rarity: 9 } })) }
        expect(nextCriticTitle([rare], [progress(247, 250)])?.title.rarity).toBe(5)
    })

    it('counts one review as one', () => {
        expect(next(progress(49, 50))).toEqual(['1 more review to the next title', 'First Title'])
    })

    it('says nothing at the last level', () => {
        expect(next(progress(2000, null))).toBeNull()
        expect(next({ ...progress(2500, 2000), maxed: true })).toBeNull()
    })

    it('says nothing without the progress, the definitions or a title', () => {
        expect(next()).toBeNull()
        expect(next(progress(250, 250))).toBeNull()
        expect(nextCriticTitle([], [progress(247, 250)])).toBeNull()
        const untitled = { ...CRITIC, tiers: CRITIC.tiers.map(tier => ({ ...tier, title: null })) }
        expect(nextCriticTitle([untitled], [progress(247, 250)])).toBeNull()
    })
})

describe('asksForRating', () => {
    const me = dailyMapFixture('todayLive').me!
    const map = dailyMapFixture('todayLive').day!.map.name

    it('asks only a player who has capped the map and has not rated it', () => {
        const rated = createRatedMaps()
        expect(asksForRating(me, map, rated.getSnapshot())).toBe(true)
        expect(asksForRating({ ...me, reviewed: true }, map, rated.getSnapshot())).toBe(false)
        const notDone = dailyMapFixture('todayLiveNotDone')
        expect(asksForRating(notDone.me!, notDone.day!.map.name, rated.getSnapshot())).toBe(false)
        const cancelled = dailyMapFixture('todayCancelled')
        expect(asksForRating(cancelled.me!, cancelled.day!.map.name, rated.getSnapshot())).toBe(true)
    })

    it('stops everywhere after a rating, also while an older answer still says not rated', () => {
        const rated = createRatedMaps()
        const seen: boolean[] = []
        rated.subscribe(() => seen.push(asksForRating(me, map, rated.getSnapshot())))
        rated.subscribe(() => seen.push(asksForRating(me, map, rated.getSnapshot())))
        rated.add(me, map)
        expect(seen).toEqual([false, false])
    })

    it('still asks for another map and another player', () => {
        const rated = createRatedMaps()
        rated.add(me, map)
        expect(asksForRating(me, 'CTF-BT-ExampleTwo', rated.getSnapshot())).toBe(true)
        expect(asksForRating({ ...me, row: { ...me.row!, user_id: '102' } }, map, rated.getSnapshot())).toBe(true)
    })
})
