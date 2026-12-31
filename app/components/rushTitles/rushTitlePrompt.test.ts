import { describe, expect, it } from 'vitest'
import { rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import type { RushHeldTitle, RushTrophy, RushUser } from '@/app/utils/api'
import { answeredAwards, awardsToAsk, readAskedAwards } from './rushTitlePrompt'

const MONTH_TITLE = {
  id: '900',
  name: 'Rusher of the Month',
  rarity: 4,
  color_r: 250,
  color_g: 204,
  color_b: 21,
} as const
const RISING_TITLE = {
  id: '901',
  name: 'Rising Rusher of the Month',
  rarity: 3,
  color_r: 74,
  color_g: 222,
  color_b: 128,
} as const
const YEAR_TITLE = {
  id: '902',
  name: '2027 Rusher of the Year',
  rarity: 5,
  color_r: 248,
  color_g: 113,
  color_b: 113,
} as const

const JANUARY: RushHeldTitle = {
  kind: 'month',
  period: '2027-01',
  awarded_at: '2027-02-02T00:05:00+00:00',
  selected: false,
  title: MONTH_TITLE,
}
const RISING: RushHeldTitle = {
  kind: 'rising',
  period: '2027-12',
  awarded_at: '2028-01-02T00:05:00+00:00',
  selected: false,
  title: RISING_TITLE,
}
const YEAR: RushHeldTitle = {
  kind: 'year',
  period: '2027',
  awarded_at: '2028-01-02T00:05:00+00:00',
  selected: false,
  title: YEAR_TITLE,
}

const JANUARY_TROPHY: RushTrophy = { kind: 'month', period: '2027-01', value: 1926.4, awarded_at: JANUARY.awarded_at }
const RISING_TROPHY: RushTrophy = { kind: 'rising', period: '2027-12', value: 645.2, awarded_at: RISING.awarded_at }
const YEAR_TROPHY: RushTrophy = { kind: 'year', period: '2027', value: 21874.9, awarded_at: YEAR.awarded_at }

function winner(
  held_titles: RushHeldTitle[],
  trophies: RushTrophy[] = [JANUARY_TROPHY, RISING_TROPHY, YEAR_TROPHY]
): Pick<RushUser, 'held_titles' | 'trophies'> {
  return { held_titles, trophies }
}

describe('awardsToAsk', () => {
  it('asks about a held title that is not worn', () => {
    expect(awardsToAsk(winner([JANUARY]), []).map((award) => award.id)).toEqual(['month:2027-01'])
  })

  it('asks nobody who holds no title', () => {
    expect(awardsToAsk(winner([]), [])).toEqual([])
    expect(awardsToAsk(rushRatingFixture('userUnranked'), [])).toEqual([])
  })

  it('leaves out a title that is already worn', () => {
    expect(awardsToAsk(winner([{ ...JANUARY, selected: true }]), [])).toEqual([])
    expect(awardsToAsk(rushRatingFixture('user'), []).map((award) => award.id)).toEqual(['month:2027-12'])
  })

  it('leaves out an award that was asked before, and asks again when the same title is won for another month', () => {
    expect(awardsToAsk(winner([JANUARY]), ['month:2027-01'])).toEqual([])
    expect(
      awardsToAsk(winner([{ ...JANUARY, period: '2027-02' }]), ['month:2027-01']).map((award) => award.id)
    ).toEqual(['month:2027-02'])
  })

  it('tells the kinds of one period apart', () => {
    expect(awardsToAsk(winner([RISING]), ['month:2027-12']).map((award) => award.id)).toEqual(['rising:2027-12'])
  })

  it('puts the rarest title first when several are waiting', () => {
    expect(awardsToAsk(winner([RISING, JANUARY, YEAR]), []).map((award) => award.id)).toEqual([
      'year:2027',
      'month:2027-01',
      'rising:2027-12',
    ])
  })

  it('describes each award with its title, period and result', () => {
    expect(awardsToAsk(winner([JANUARY, RISING, YEAR]), [])).toEqual([
      { id: 'year:2027', title: YEAR_TITLE, period: '2027', result: 'Rating 21,875', passesOn: false },
      { id: 'month:2027-01', title: MONTH_TITLE, period: 'January 2027', result: 'Rating 1,926', passesOn: true },
      {
        id: 'rising:2027-12',
        title: RISING_TITLE,
        period: 'December 2027',
        result: '+645 Rush Rating',
        passesOn: true,
      },
    ])
  })

  it('leaves the result out when the award has no trophy', () => {
    expect(awardsToAsk(winner([JANUARY], []), [])[0].result).toBeNull()
  })
})

describe('the stored answers', () => {
  it('reads anything but a list of award names as nothing asked yet', () => {
    expect(readAskedAwards(undefined)).toEqual([])
    expect(readAskedAwards({ 'month:2027-01': true })).toEqual([])
    expect(readAskedAwards(['month:2027-01', 7, null])).toEqual(['month:2027-01'])
  })

  it('adds every award of one dialog once and keeps the earlier answers', () => {
    const awards = awardsToAsk(winner([JANUARY, YEAR]), [])
    expect(answeredAwards(['rising:2027-01', 'year:2027'], awards)).toEqual([
      'rising:2027-01',
      'year:2027',
      'month:2027-01',
    ])
  })
})
