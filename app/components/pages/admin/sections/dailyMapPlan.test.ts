import { describe, expect, it } from 'vitest'
import { dailyMapFixture } from '@/app/utils/fixtures/dailyMapFixtures'
import {
  bonusMonthOptions, bonusMonthStarted, bonusText, goalText, planDays, settingsChange, settingsDraft, sourceLabel,
  staffActionText, startLabel, withOpenMonth,
} from './dailyMapPlan'

const FEBRUARY = Date.parse('2027-02-02T21:00:00Z')

describe('planDays', () => {
  it('lists each of the 14 days a map can be planned for', () => {
    const days = planDays(dailyMapFixture('admin'))
    expect(days).toHaveLength(14)
    expect(days[0].day).toBe('2027-02-03')
    expect(days[13].day).toBe('2027-02-16')
  })

  it('shows the automatic next map, the forced ones with their person, and the free days', () => {
    const days = planDays(dailyMapFixture('admin'))
    expect(days[0]).toEqual({
      day: '2027-02-03', isNext: true, startsAt: '2027-02-03T18:00:00+00:00', map: 'CTF-BT-ExampleSecret', source: 'auto', plannedBy: null,
    })
    expect(days[7]).toEqual({
      day: '2027-02-10', isNext: false, startsAt: '2027-02-10T18:00:00+00:00', map: 'CTF-BT-ExampleForced', source: 'forced', plannedBy: 'Alpha',
    })
    expect(days[1]).toEqual({ day: '2027-02-04', isNext: false, startsAt: null, map: null, source: null, plannedBy: null })
  })

  it('names who forced the next day when the plan lists it too', () => {
    const overview = dailyMapFixture('admin')
    const forced = { ...overview.next!, source: 'forced' as const }
    const [next] = planDays({ ...overview, next: forced, planned: [{ ...forced, planned_by: 'Bravo' }, ...overview.planned] })
    expect(next).toMatchObject({ isNext: true, source: 'forced', plannedBy: 'Bravo' })
  })

  it('marks the first day as the next one while it has no map', () => {
    const days = planDays(dailyMapFixture('adminEmpty'))
    expect(days).toHaveLength(14)
    expect(days[0]).toEqual({ day: '2026-12-24', isNext: true, startsAt: null, map: null, source: null, plannedBy: null })
    expect(days[13].day).toBe('2027-01-06')
  })

  it('crosses a clock change without losing or repeating a day', () => {
    const days = planDays({ ...dailyMapFixture('adminEmpty'), plannable: { from: '2027-03-27', to: '2027-03-30' } })
    expect(days.map((entry) => entry.day)).toEqual(['2027-03-27', '2027-03-28', '2027-03-29', '2027-03-30'])
  })

  it('lists nothing for a range it cannot read', () => {
    expect(planDays({ ...dailyMapFixture('adminEmpty'), plannable: { from: '', to: '' } })).toEqual([])
  })
})

describe('the words for a day', () => {
  it('says how a map was picked', () => {
    expect([sourceLabel('auto'), sourceLabel('new'), sourceLabel('forced')]).toEqual(['Automatic', 'New map', 'Forced'])
  })

  it('shows a start in the time zone of the reader', () => {
    expect(startLabel('2027-02-03T18:00:00+00:00', 'America/New_York', 'en-US')).toBe('Wed, Feb 3, 1:00 PM')
    expect(startLabel('2027-02-03T18:00:00+00:00', 'Asia/Tokyo', 'en-US')).toBe('Thu, Feb 4, 3:00 AM')
    expect(startLabel('nonsense')).toBe('—')
  })

  it('shows the progress towards the shared goal', () => {
    expect(goalText({ target: 10, players: 4, reached: false })).toBe('4 of 10 players')
    expect(goalText({ target: 5, players: 7, reached: true })).toBe('7 players, goal of 5 reached')
  })
})

describe('the first month with a bonus', () => {
  it('offers the running month, the ones after it, and none', () => {
    const options = bonusMonthOptions(null, FEBRUARY)
    expect(options[0]).toEqual({ value: '', label: 'No month yet' })
    expect(options[1]).toEqual({ value: '2027-02', label: 'February 2027' })
    expect(options).toHaveLength(14)
    expect(options[13]).toEqual({ value: '2028-02', label: 'February 2028' })
  })

  it('starts a month at 00:00 UTC on the 1st', () => {
    expect(bonusMonthOptions(null, Date.parse('2027-02-28T23:59:59Z'))[1].value).toBe('2027-02')
    expect(bonusMonthOptions(null, Date.parse('2027-03-01T00:00:00Z'))[1].value).toBe('2027-03')
    expect(bonusMonthStarted('2027-03', Date.parse('2027-02-28T23:59:59Z'))).toBe(false)
    expect(bonusMonthStarted('2027-03', Date.parse('2027-03-01T00:00:00Z'))).toBe(true)
    expect(bonusMonthStarted(null, FEBRUARY)).toBe(false)
  })

  it('keeps a stored month that is further away than the offered ones', () => {
    expect(bonusMonthOptions('2029-01', FEBRUARY).at(-1)).toEqual({ value: '2029-01', label: 'January 2029' })
  })

  it('says that days give no points until then', () => {
    expect(bonusText(null, null, FEBRUARY)).toBe('Days give no points until a month is set. It can be this month or a later one.')
    expect(bonusText('2027-03', null, FEBRUARY)).toBe('Days give no points until March 2027.')
  })

  it('says what the running month does before it is saved, and that it stays after', () => {
    expect(bonusText('2027-02', null, FEBRUARY)).toBe('Every day of February 2027 gives points, also the days that are over. Once saved, this can’t be changed.')
    expect(bonusText('2027-02', '2027-02', FEBRUARY)).toBe('Days give points since February 2027. A month that has started can’t be changed.')
  })
})

describe('settingsChange', () => {
  const stored = { goal_players: 10, goal_players_hard: 5, bonus_from: null }

  it('has nothing to send for untouched settings', () => {
    expect(settingsChange(settingsDraft(stored), stored)).toEqual({ changes: {}, error: null })
  })

  it('sends only what changed', () => {
    expect(settingsChange({ ...settingsDraft(stored), goal_players: ' 12 ' }, stored)).toEqual({ changes: { goal_players: 12 }, error: null })
    expect(settingsChange({ ...settingsDraft(stored), bonus_from: '2027-03' }, stored)).toEqual({ changes: { bonus_from: '2027-03' }, error: null })
  })

  it('sends null to take the month back', () => {
    const planned = { ...stored, bonus_from: '2027-03' }
    expect(settingsChange({ ...settingsDraft(planned), bonus_from: '' }, planned)).toEqual({ changes: { bonus_from: null }, error: null })
  })

  it.each(['', '0', '-3', '2.5', '1e2', 'ten'])('refuses the goal %j', (goal) => {
    const refused = { changes: {}, error: 'A goal is a whole number of at least 1.' }
    expect(settingsChange({ ...settingsDraft(stored), goal_players: goal }, stored)).toEqual(refused)
    expect(settingsChange({ ...settingsDraft(stored), goal_players_hard: goal }, stored)).toEqual(refused)
  })
})

describe('withOpenMonth', () => {
  const stored = { goal_players: 10, goal_players_hard: 5, bonus_from: null }
  const MARCH = Date.parse('2027-03-01T00:00:00Z')

  it('keeps a chosen month that is not over', () => {
    const draft = { ...settingsDraft(stored), bonus_from: '2027-03' }
    for (const now of [FEBRUARY, MARCH]) expect(withOpenMonth(draft, stored, now)).toEqual(draft)
  })

  it('drops a chosen month once it is over and keeps the goals', () => {
    const draft = { ...settingsDraft(stored), goal_players: '12', bonus_from: '2027-02' }
    expect(settingsChange(withOpenMonth(draft, stored, MARCH), stored)).toEqual({ changes: { goal_players: 12 }, error: null })
  })

  it('goes back to the stored month once that has started', () => {
    const planned = { ...stored, bonus_from: '2027-03' }
    for (const month of ['', '2027-04']) {
      const draft = { ...settingsDraft(planned), bonus_from: month }
      expect(settingsChange(withOpenMonth(draft, planned, MARCH), planned)).toEqual({ changes: {}, error: null })
    }
  })
})

describe('staffActionText', () => {
  it('says what a cancel does and asks for a reason', () => {
    const text = staffActionText({ kind: 'cancel', day: '2027-02-02', map: 'CTF-BT-Example' })
    expect(text.withReason).toBe(true)
    expect(text.message).toBe(
      'CTF-BT-Example stops being Map of the Day now, and no other map takes its place today. Caps already made still count and nobody loses a streak.',
    )
  })

  it('names the map a skip rejects', () => {
    const text = staffActionText({ kind: 'skip', day: '2027-02-03', map: 'CTF-BT-ExampleSecret' })
    expect(text.withReason).toBe(false)
    expect(text.message).toBe('CTF-BT-ExampleSecret won’t run on Wed, Feb 3, 2027. Another map is drawn at once.')
  })

  it('names the map a forced one replaces, and warns about a map that is never picked', () => {
    const plan = { kind: 'plan', day: '2027-02-10', map: 'CTF-BT-ExampleTwo', replaces: null, excluded: false } as const
    expect(staffActionText(plan).message).toBe('CTF-BT-ExampleTwo will be Map of the Day on Wed, Feb 10, 2027.')
    expect(staffActionText({ ...plan, replaces: 'CTF-BT-ExampleSecret' }).message).toBe(
      'CTF-BT-ExampleTwo will be Map of the Day on Wed, Feb 10, 2027. It replaces CTF-BT-ExampleSecret.',
    )
    expect(staffActionText({ ...plan, excluded: true }).message).toBe(
      'CTF-BT-ExampleTwo will be Map of the Day on Wed, Feb 10, 2027. It is on the Never pick list, but it can still be forced.',
    )
  })

  it('says what follows a map that is taken back', () => {
    const unplan = { kind: 'unplan', day: '2027-02-10', map: 'CTF-BT-ExampleForced', isNext: false } as const
    expect(staffActionText(unplan).message).toBe('CTF-BT-ExampleForced won’t run on Wed, Feb 10, 2027. The day is free again.')
    expect(staffActionText({ ...unplan, isNext: true }).message).toBe(
      'CTF-BT-ExampleForced won’t run on Wed, Feb 10, 2027. An automatic map is drawn at once.',
    )
  })

  it('asks for a reason to exclude and says when the next map changes with it', () => {
    const exclude = { kind: 'exclude', map: 'CTF-BT-ExampleTwo', isNextPick: false } as const
    expect(staffActionText(exclude)).toMatchObject({ withReason: true, message: 'CTF-BT-ExampleTwo is never picked automatically again, until someone lifts it.' })
    expect(staffActionText({ ...exclude, isNextPick: true }).message).toBe(
      'CTF-BT-ExampleTwo is never picked automatically again, until someone lifts it. It is the next map, so another is drawn at once.',
    )
  })

  it('says that a lifted map can be picked again', () => {
    expect(staffActionText({ kind: 'lift', map: 'CTF-BT-ExampleOld' })).toMatchObject({
      withReason: false, message: 'CTF-BT-ExampleOld can be picked automatically again.',
    })
  })
})
