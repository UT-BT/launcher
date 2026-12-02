import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ArchetypeKey, PlayerRecap, PlayerRecapChapters, RecapUnit, Standing } from '@/app/utils/api'
import {
    COMMUNITY_RECAP_FIXTURES,
    PLAYER_RECAP_FIXTURES,
    RECAP_FIXTURE_NAMES,
    RECAP_STATUS_FIXTURES,
    communityRecapFixture,
    recapFixture,
} from './recapFixtures'

const FIXTURE_DIR = resolve(__dirname, 'recap')
const SYNTHETIC_ID_PREFIX = '9000000000'
const SYNTHETIC_MAP_PREFIX = 'CTF-BT-Test'

const PLAYERS = Object.values(PLAYER_RECAP_FIXTURES)
const COMMUNITIES = Object.values(COMMUNITY_RECAP_FIXTURES)
const STATUSES = Object.values(RECAP_STATUS_FIXTURES)
const EVERY_FIXTURE: unknown[] = [...PLAYERS, ...COMMUNITIES, ...STATUSES]

const CHAPTERS = {
    opening: true,
    time: true,
    clock: true,
    maps: true,
    runs: true,
    records: true,
    nemesis: true,
    crew: true,
    rival: true,
    cup: true,
    clan: true,
    mapper: true,
    archetype: true,
    note: true,
} satisfies Record<keyof PlayerRecapChapters, true>

const TIERS = { full: true, mapper: true, short: true } satisfies Record<PlayerRecap['tier'], true>
const UNITS = { hours: true, caps: true } satisfies Record<RecapUnit, true>
const ZONE_SOURCES = { saved: true, server: true } satisfies Record<PlayerRecap['time_zone']['source'], true>
const ARCHETYPES = {
    grinder: true,
    record_hunter: true,
    explorer: true,
    specialist: true,
    night_owl: true,
    social_butterfly: true,
    team_player: true,
    architect: true,
    glow_up: true,
    weekend_warrior: true,
} satisfies Record<ArchetypeKey, true>
type Cup = NonNullable<PlayerRecapChapters['cup']>
const CUP_ROLES = { player: true, crew: true } satisfies Record<Cup['role'], true>
const MEDALS = { gold: true, silver: true, bronze: true } satisfies Record<NonNullable<Cup['medal']>, true>
const CREW_ROLES = { caster: true, streamer: true, referee: true } satisfies Record<NonNullable<Cup['crew_roles']>[number]['role'], true>

function entries(value: unknown, path: string[] = []): { path: string[]; value: unknown }[] {
    const here = { path, value }
    if (Array.isArray(value)) return [here, ...value.flatMap(item => entries(item, path))]
    if (value && typeof value === 'object') return [here, ...Object.entries(value).flatMap(([key, item]) => entries(item, [...path, key]))]
    return [here]
}

function last(path: string[]): string {
    return path[path.length - 1] ?? ''
}

function standings(recap: PlayerRecap): Standing[] {
    const { time, runs, cup } = recap.chapters
    return [time?.standing, runs?.standing, cup?.predictions?.standing].filter((standing): standing is Standing => standing !== undefined)
}

function playerWhere(test: (recap: PlayerRecap) => boolean): boolean {
    return PLAYERS.some(test)
}

describe('recap fixtures', () => {
    it('registers every file on disk exactly once', () => {
        const onDisk = readdirSync(FIXTURE_DIR).filter(file => file.endsWith('.json')).sort()
        expect(RECAP_FIXTURE_NAMES.map(name => `${name}.json`).sort()).toEqual(onDisk)
        expect(new Set(RECAP_FIXTURE_NAMES).size).toBe(RECAP_FIXTURE_NAMES.length)
    })

    it('use only synthetic player ids', () => {
        const ids = EVERY_FIXTURE.flatMap(fixture => entries(fixture))
            .filter(({ path, value }) => typeof value === 'string' && (last(path) === 'id' || /^\d{15,20}$/.test(value)))
            .map(({ value }) => value as string)
            .filter(value => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value))
        expect(ids.length).toBeGreaterThan(20)
        for (const id of ids) expect(id.startsWith(SYNTHETIC_ID_PREFIX), id).toBe(true)
        for (const recap of PLAYERS) {
            for (const url of Object.values(recap.cards)) expect(url).toContain(`/${recap.player.id}/`)
        }
    })

    it('use only invented map names', () => {
        const maps = EVERY_FIXTURE.flatMap(fixture => entries(fixture))
            .filter(({ path, value }) => typeof value === 'string' && ['map', 'maps', 'top_maps', 'nemesis'].includes(last(path)))
            .map(({ value }) => value as string)
        expect(maps.length).toBeGreaterThan(20)
        for (const map of maps) expect(map.startsWith(SYNTHETIC_MAP_PREFIX), map).toBe(true)
    })

    it('hold only the enum values the contract allows', () => {
        for (const recap of PLAYERS) {
            expect(recap.schema).toBe(1)
            expect(TIERS).toHaveProperty(recap.tier)
            expect(UNITS).toHaveProperty(recap.unit)
            expect(ZONE_SOURCES).toHaveProperty(recap.time_zone.source)
            for (const key of Object.keys(recap.chapters)) expect(CHAPTERS).toHaveProperty(key)
            const { opening, archetype, cup } = recap.chapters
            if (opening) expect(UNITS).toHaveProperty(opening.unit)
            if (recap.summary.archetype) expect(ARCHETYPES).toHaveProperty(recap.summary.archetype)
            if (archetype) {
                expect(ARCHETYPES).toHaveProperty(archetype.key)
                for (const trait of archetype.traits) expect(ARCHETYPES).toHaveProperty(trait.key)
            }
            if (cup) {
                expect(CUP_ROLES).toHaveProperty(cup.role)
                if (cup.medal) expect(MEDALS).toHaveProperty(cup.medal)
                for (const role of cup.crew_roles ?? []) expect(CREW_ROLES).toHaveProperty(role.role)
                for (const step of cup.path ?? []) if (step.score) expect(step.score).toHaveLength(2)
                if (cup.group_maps) expect(cup.group_maps).toHaveLength(2)
            }
            for (const standing of standings(recap)) {
                if (standing === null) continue
                const keys = Object.keys(standing).sort()
                expect([['of', 'rank'], ['top_pct']]).toContainEqual(keys)
            }
        }
        for (const recap of COMMUNITIES) {
            expect(recap.schema).toBe(1)
            expect(UNITS).toHaveProperty(recap.unit)
            expect(recap.months.caps).toHaveLength(12)
            if (recap.months.hours) expect(recap.months.hours).toHaveLength(12)
            for (const place of recap.cup?.podium ?? []) expect([1, 2, 3]).toContain(place.place)
        }
        for (const status of STATUSES) expect(typeof status.live).toBe('boolean')
    })

    it('cover every tier, unit and chapter', () => {
        for (const tier of Object.keys(TIERS)) expect(playerWhere(recap => recap.tier === tier), tier).toBe(true)
        for (const unit of Object.keys(UNITS)) expect(playerWhere(recap => recap.unit === unit), unit).toBe(true)
        for (const chapter of Object.keys(CHAPTERS)) {
            expect(playerWhere(recap => chapter in recap.chapters), chapter).toBe(true)
            expect(playerWhere(recap => !(chapter in recap.chapters)), `${chapter} absent`).toBe(true)
        }
    })

    it('cover every chapter variant the rules allow', () => {
        const variants: Record<string, (recap: PlayerRecap) => boolean> = {
            'standing as a rank': recap => standings(recap).some(standing => !!standing && 'rank' in standing),
            'standing as a percentile': recap => standings(recap).some(standing => !!standing && 'top_pct' in standing),
            'standing withheld': recap => standings(recap).some(standing => standing === null),
            'opening in caps': recap => recap.chapters.opening?.unit === 'caps',
            'opening without a busiest day': recap => !!recap.chapters.opening && !recap.chapters.opening.busiest_day,
            'time with last year': recap => recap.chapters.time?.previous_year_hours !== undefined,
            'time without last year': recap => !!recap.chapters.time && recap.chapters.time.previous_year_hours === undefined,
            'one home server': recap => recap.chapters.time?.servers.length === 1,
            'an unrated top map': recap => !!recap.chapters.maps?.top.some(top => top.difficulty === null),
            'no hardest new conquest': recap => !!recap.chapters.maps && !recap.chapters.maps.hardest_new,
            'no streak': recap => !!recap.chapters.runs && !recap.chapters.runs.streak,
            'no glow-up': recap => !!recap.chapters.runs && !recap.chapters.runs.glow_up,
            'zero dodges': recap => recap.chapters.runs?.dodges === 0,
            'a reign still held': recap => recap.chapters.records?.longest_reign?.ongoing === true,
            'a reign that ended': recap => recap.chapters.records?.longest_reign?.ongoing === false,
            'records taken from nobody': recap => recap.chapters.records?.taken_from.length === 0,
            'no record partner': recap => !!recap.chapters.records && !recap.chapters.records.partner,
            'no closest miss': recap => !!recap.chapters.records && !recap.chapters.records.closest_miss,
            'nemesis without hours rank': recap => !!recap.chapters.nemesis && recap.chapters.nemesis.hours_rank === undefined,
            'crew without partners': recap => recap.chapters.crew?.partners.length === 0,
            'cup player with gold': recap => recap.chapters.cup?.medal === 'gold',
            'cup player with silver one map from gold': recap => recap.chapters.cup?.one_map_from_gold === true,
            'cup player with bronze': recap => recap.chapters.cup?.medal === 'bronze',
            'cup player without a medal': recap => recap.chapters.cup?.role === 'player' && !recap.chapters.cup.medal,
            'cup crew': recap => !!recap.chapters.cup?.crew_roles?.length,
            'cup predictor only': recap => recap.chapters.cup?.role === 'crew' && !recap.chapters.cup.crew_roles && !!recap.chapters.cup.predictions,
            'predictions without a best call': recap => !!recap.chapters.cup?.predictions && !recap.chapters.cup.predictions.best_call,
            'a mapper map without a record holder': recap => !!recap.chapters.mapper?.maps.some(map => !map.wr_holder),
            'an archetype with no traits': recap => recap.chapters.archetype?.traits.length === 0,
            'a hidden own recap': recap => recap.viewer.is_owner && recap.viewer.hidden === true,
            'another player viewing': recap => !recap.viewer.is_owner,
        }
        for (const [name, test] of Object.entries(variants)) expect(playerWhere(test), name).toBe(true)
        expect(STATUSES.some(status => status.featured !== null)).toBe(true)
        expect(STATUSES.some(status => status.owner)).toBe(true)
    })

    it('carry every extra stat in full and community-2026', () => {
        const { time, maps, runs, nemesis } = recapFixture('full').chapters
        expect(time?.grind_minutes_per_cap).toBeDefined()
        expect(maps?.hardest_earned).toBeDefined()
        expect(maps?.new_releases).toBeDefined()
        expect(maps?.difficulty).toBeDefined()
        expect(runs?.dodges).toBeDefined()
        expect(nemesis?.unbeaten).toBeDefined()

        const community = communityRecapFixture('community-2026')
        expect(community.totals.dodges).not.toBeNull()
        expect(community.totals.spectating_hours).not.toBeNull()
        expect(community.totals.deaths).toBeGreaterThan(0)
        expect(community.totals.maps_capped).toBeGreaterThan(0)
        expect(community.months.hours).toHaveLength(12)
        expect(community.most_beaten_wr).toBeDefined()
        expect(community.hardest_map).toBeDefined()
        expect(community.hall_of_fame.maps.length).toBeGreaterThan(0)
    })

    it('drop the dodges, the unbeaten map and new releases in full-pct', () => {
        const { time, maps, runs, nemesis } = recapFixture('full-pct').chapters
        expect(runs).toBeDefined()
        expect(runs?.dodges).toBeUndefined()
        expect(nemesis).toBeDefined()
        expect(nemesis?.unbeaten).toBeUndefined()
        expect(maps).toBeDefined()
        expect(maps?.new_releases).toBeUndefined()
        expect(time?.grind_minutes_per_cap).toBeDefined()
        expect(maps?.hardest_earned).toBeDefined()
        expect(maps?.difficulty).toBeDefined()
    })

    it('carry no playtime-only stat in the caps-only years', () => {
        const capsOnly = recapFixture('caps-only-2023')
        expect(capsOnly.unit).toBe('caps')
        expect(capsOnly.chapters.time).toBeUndefined()
        expect(capsOnly.chapters.clock).toBeUndefined()
        expect(capsOnly.chapters.crew).toBeUndefined()
        expect(capsOnly.chapters.maps?.hardest_earned).toBeUndefined()
        expect(capsOnly.chapters.maps?.difficulty).toBeUndefined()
        expect(capsOnly.chapters.nemesis?.unbeaten).toBeUndefined()
        expect(capsOnly.chapters.maps?.top.every(top => top.hours === 0)).toBe(true)
        expect(capsOnly.summary.hours).toBeUndefined()

        const community = communityRecapFixture('community-2022')
        expect(community.unit).toBe('caps')
        expect(community.totals.hours).toBeNull()
        expect(community.totals.dodges).toBeNull()
        expect(community.totals.spectating_hours).toBeNull()
        expect(community.months.hours).toBeNull()
        expect(community.hardest_map).toBeUndefined()
        expect(community.map_of_the_year?.caps).toBeDefined()
        expect(community.map_of_the_year?.hours).toBeUndefined()
        expect(community.busiest_day?.caps).toBeDefined()
    })

    it('hands out copies, so a test can change one without touching the next', () => {
        const first = recapFixture('full')
        first.player.alias = 'Changed'
        expect(recapFixture('full').player.alias).not.toBe('Changed')
    })
})
