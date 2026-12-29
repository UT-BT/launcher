import { describe, expect, it } from 'vitest'
import type { RushWinners } from '@/app/utils/api'
import { rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import { rushYearToCelebrate } from './rushYear'

const AWARDED_AT = '2028-01-02T00:05:00+00:00'
const at = (iso: string) => Date.parse(iso)
const JANUARY_5 = at('2028-01-05T12:00:00Z')

const winners = rushRatingFixture('winners')

function month(key: string, monthWinner: string, risingWinner: string): RushWinners['periods'][number] {
  const player = { alias: null, active_title: null, value: 1, maps_counted: null }
  return {
    key,
    kind: 'month',
    winners: [
      { ...player, kind: 'month', user_id: monthWinner },
      { ...player, kind: 'rising', user_id: risingWinner },
    ],
  }
}

describe('rushYearToCelebrate', () => {
  it('celebrates the winner of the year with the yearly result', () => {
    expect(rushYearToCelebrate(winners, JANUARY_5)).toMatchObject({
      id: 'rush-2027',
      year: '2027',
      winner: {
        user_id: '101',
        alias: 'Alpha',
        value: 21874.9,
        maps_counted: 250,
        active_title: { name: '2027 Rusher of the Year' },
      },
    })
  })

  it.each([
    ['2028-01-02T00:04:59Z', false],
    [AWARDED_AT, true],
    ['2028-01-16T00:04:59Z', true],
    ['2028-01-16T00:05:00Z', false],
    ['2028-07-01T00:00:00Z', false],
  ])('at %s it is due: %s', (now, due) => {
    expect(rushYearToCelebrate(winners, at(now)) !== null).toBe(due)
  })

  it('has nothing to celebrate without a yearly winner, or without a time of the award', () => {
    const holders = winners.holders.filter((holder) => holder.kind !== 'year')
    expect(rushYearToCelebrate({ ...winners, holders }, JANUARY_5)).toBeNull()
    expect(rushYearToCelebrate(rushRatingFixture('winnersEmpty'), JANUARY_5)).toBeNull()
    expect(rushYearToCelebrate(rushRatingFixture('winnersProvisional'), JANUARY_5)).toBeNull()
    const undated = winners.holders.map((holder) => ({ ...holder, awarded_at: '' }))
    expect(rushYearToCelebrate({ ...winners, holders: undated }, JANUARY_5)).toBeNull()
  })

  it('lists the monthly titles the winner won that year, in the order of the year', () => {
    const periods = [
      winners.periods[0],
      month('2028-01', '101', '102'),
      month('2027-12', '101', '102'),
      month('2027-11', '103', '101'),
      month('2027-03', '101', '103'),
      month('2027-01', '102', '103'),
    ]
    expect(rushYearToCelebrate({ ...winners, periods }, JANUARY_5)?.monthlyTitles).toEqual([
      { kind: 'month', title: 'Rusher of the Month', months: ['March', 'December'] },
      { kind: 'rising', title: 'Rising Rusher of the Month', months: ['November'] },
    ])
  })

  it('leaves out a monthly title the winner never won', () => {
    expect(rushYearToCelebrate({ ...winners, periods: [winners.periods[0]] }, JANUARY_5)?.monthlyTitles).toEqual([])
    const periods = [month('2027-12', '101', '102')]
    expect(rushYearToCelebrate({ ...winners, periods }, JANUARY_5)?.monthlyTitles.map(({ kind }) => kind)).toEqual([
      'month',
    ])
  })
})
