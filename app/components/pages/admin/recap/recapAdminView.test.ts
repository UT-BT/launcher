import { describe, expect, it } from 'vitest'
import type { RecapAnalytics } from '@/app/utils/api'
import { appendRecentPage, dropOffInStoryOrder, formatShare, recomputeRequest, yearOptions } from './recapAdminView'

type RecentItem = RecapAnalytics['recent']['items'][number]

function view(id: string): RecentItem {
  return {
    id,
    viewer: null,
    recap: { id: '900000000000000001', alias: 'NovaTrail' },
    source: 'link',
    furthest_slide: 'intro',
    finished: false,
    card_downloads: 0,
    link_copies: 0,
    started_at: '2026-12-20T10:00:00Z',
    last_seen_at: '2026-12-20T10:05:00Z',
  }
}

describe('dropOffInStoryOrder', () => {
  it('orders the slides as the story plays them, whatever order they arrive in', () => {
    const ordered = dropOffInStoryOrder([
      { slide: 'summary', share: 0.4 },
      { slide: 'intro', share: 1 },
      { slide: 'nemesis', share: 0.6 },
      { slide: 'opening', share: 0.9 },
    ])
    expect(ordered.map((row) => row.slide)).toEqual(['intro', 'opening', 'nemesis', 'summary'])
  })

  it('keeps a slide key it does not know at the end instead of dropping it', () => {
    const ordered = dropOffInStoryOrder([
      { slide: 'later' as never, share: 0.2 },
      { slide: 'intro', share: 1 },
    ])
    expect(ordered.map((row) => row.slide)).toEqual(['intro', 'later'])
  })
})

describe('formatShare', () => {
  it('reads a fraction as a whole percent', () => {
    expect(formatShare(0.734)).toBe('73%')
    expect(formatShare(1)).toBe('100%')
    expect(formatShare(0)).toBe('0%')
  })
})

describe('yearOptions', () => {
  it('lists the live years newest first', () => {
    expect(yearOptions([2023, 2026, 2024])).toEqual([2026, 2024, 2023])
  })

  it('is empty without a status', () => {
    expect(yearOptions(undefined)).toEqual([])
  })
})

describe('appendRecentPage', () => {
  it('adds the next page after the rows already shown', () => {
    expect(appendRecentPage([view('a'), view('b')], [view('c')]).map((row) => row.id)).toEqual(['a', 'b', 'c'])
  })

  it('skips a row that is already shown', () => {
    expect(appendRecentPage([view('a'), view('b')], [view('b'), view('c')]).map((row) => row.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('recomputeRequest', () => {
  it('builds the body from the form', () => {
    expect(recomputeRequest({ year: 2026, playerId: ' 900000000000000001 ', community: true })).toEqual({
      body: { year: 2026, user_id: '900000000000000001', community: true },
    })
    expect(recomputeRequest({ year: 2025, playerId: '900000000000000002', community: false })).toEqual({
      body: { year: 2025, user_id: '900000000000000002', community: false },
    })
  })

  it.each(['', '   ', 'NovaTrail', '12a4', '1'.repeat(21)])('refuses the player id %j', (playerId) => {
    expect(recomputeRequest({ year: 2026, playerId, community: false })).toEqual({ error: 'Enter a player id: digits only.' })
  })

  it('needs a year', () => {
    expect(recomputeRequest({ year: null, playerId: '900000000000000001', community: false })).toEqual({ error: 'Pick a year.' })
  })
})
