import { describe, expect, it } from 'vitest'
import { dailyMapFixture } from '@/app/utils/fixtures/dailyMapFixtures'
import { isDay, ownResult, playersText, winnerText } from './pastView'

const { rows } = dailyMapFixture('days')
const byDay = (day: string) => rows.find(row => row.day.day === day)!

describe('a past day', () => {
    it('counts its players', () => {
        expect(playersText(byDay('2027-02-01').day)).toBe('14 players')
        expect(playersText({ ...byDay('2027-02-01').day, goal: { target: 10, players: 1, reached: false } })).toBe('1 player')
    })

    it('says why there is no winner, and nothing for a cancelled day', () => {
        expect(winnerText(byDay('2027-02-01'))).toBeNull()
        expect(winnerText(byDay('2027-01-30'))).toBeNull()
        expect(winnerText(byDay('2027-01-28'))).toBe('Nobody capped this map.')
        expect(winnerText({ ...byDay('2027-02-01'), winner: null })).toBe('No verified time yet.')
    })

    it('gives the own place, and nothing signed out or for a cancelled day', () => {
        const { day } = byDay('2027-02-01')
        expect(ownResult(byDay('2027-02-01'))).toBe('You: #4')
        expect(ownResult({ day, me: { done: false, place: null } })).toBe('You: not capped')
        expect(ownResult({ day, me: null })).toBeNull()
        for (const done of [true, false]) expect(ownResult({ day: { ...day, state: 'cancelled' }, me: { done, place: null } })).toBeNull()
    })
})

describe('isDay', () => {
    it('takes only a day of the calendar', () => {
        expect(isDay('2027-02-02')).toBe(true)
        for (const day of ['2027-02-30', '2027-2-2', 'today', '']) expect(isDay(day)).toBe(false)
    })
})
