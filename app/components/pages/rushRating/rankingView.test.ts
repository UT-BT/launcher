import { describe, expect, it } from 'vitest'
import { rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import type { RushRatingRow } from '@/app/utils/api'
import { cachedRanking, cacheOfList, EMPTY_RANKING_CACHE, ownRowOffPage, rankingStatus, type RankingRequest } from './rankingView'

const REQUEST: RankingRequest = { listId: 'overall', listKey: 'everyone', page: 1, pageSize: 50, search: '' }

const listed = cachedRanking(rushRatingFixture('ratings'), REQUEST)
const beforeFirstRun = cachedRanking(rushRatingFixture('ratingsEmpty'), REQUEST)
const nobody = cachedRanking({ ...rushRatingFixture('ratings'), total: 0, rows: [] }, REQUEST)

describe('rankingStatus', () => {
    it('loads until the first answer is in', () => {
        expect(rankingStatus(EMPTY_RANKING_CACHE, REQUEST, false)).toBe('loading')
    })

    it('shows the rows of the list that was asked for', () => {
        expect(rankingStatus(listed, REQUEST, false)).toBe('rows')
    })

    it('loads when the rows belong to another search', () => {
        expect(rankingStatus(listed, { ...REQUEST, listKey: 'alpha', search: 'alpha' }, false)).toBe('loading')
    })

    it('keeps the rows on screen while another page of the same list loads', () => {
        expect(rankingStatus(listed, { ...REQUEST, page: 2 }, false)).toBe('rows')
    })

    it('loads while a page past the end is corrected', () => {
        expect(rankingStatus(listed, { ...REQUEST, page: 99 }, false)).toBe('loading')
        const pastTheEnd = cachedRanking({ ...rushRatingFixture('ratings'), rows: [] }, { ...REQUEST, page: 99 })
        expect(rankingStatus(pastTheEnd, REQUEST, false)).toBe('loading')
    })

    it('tells a ranking that was never calculated from one without players', () => {
        expect(rankingStatus(beforeFirstRun, REQUEST, false)).toBe('not-calculated')
        expect(rankingStatus(nobody, REQUEST, false)).toBe('empty')
    })

    it('says so when a search finds nobody', () => {
        const request = { ...REQUEST, listKey: 'zzz', search: 'zzz' }
        const answer = cachedRanking({ ...rushRatingFixture('ratings'), total: 0, rows: [] }, request)
        expect(rankingStatus(answer, request, false)).toBe('no-match')
    })

    it('reports a failure when the page asked for is not here', () => {
        expect(rankingStatus(EMPTY_RANKING_CACHE, REQUEST, true)).toBe('error')
        expect(rankingStatus(listed, { ...REQUEST, page: 2 }, true)).toBe('error')
    })

    it('keeps the rows when only a refresh of them failed', () => {
        expect(rankingStatus(listed, REQUEST, true)).toBe('rows')
    })
})

describe('ownRowOffPage', () => {
    const signedIn = cachedRanking(rushRatingFixture('ratingsSignedIn'), REQUEST)

    const viewerId = signedIn.me!.user_id
    const onPage = { ...signedIn, me: signedIn.rows[4] as RushRatingRow }

    it.each(['rows', 'loading', 'no-match', 'error'] as const)('gives the own row when it is not on the page (%s)', status => {
        expect(ownRowOffPage(signedIn, viewerId, status)?.rank).toBe(137)
    })

    it('gives nothing when the own row is on the page', () => {
        expect(ownRowOffPage(onPage, onPage.me.user_id, 'rows')).toBeNull()
    })

    it('gives the own row when an error replaced the page it was on', () => {
        expect(ownRowOffPage(onPage, onPage.me.user_id, 'error')).toBe(onPage.me)
    })

    it('gives nothing once somebody else is signed in, or nobody', () => {
        expect(ownRowOffPage(signedIn, 'another-player', 'loading')).toBeNull()
        expect(ownRowOffPage(signedIn, null, 'loading')).toBeNull()
    })

    it('gives nothing signed out', () => {
        expect(ownRowOffPage(listed, viewerId, 'rows')).toBeNull()
    })
})

describe('cacheOfList', () => {
    it('keeps what belongs to the list, whatever was searched', () => {
        expect(cacheOfList(listed, 'overall')).toBe(listed)
    })

    it('drops the rows, the own row and the last update of another list', () => {
        expect(cacheOfList(cachedRanking(rushRatingFixture('ratingsSignedIn'), REQUEST), '2027-01')).toBe(EMPTY_RANKING_CACHE)
    })
})
