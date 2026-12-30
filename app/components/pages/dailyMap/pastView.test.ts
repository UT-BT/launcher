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

    it('says that nobody did the map, and nothing for a cancelled day', () => {
        expect(winnerText(byDay('2027-02-01'))).toBeNull()
        expect(winnerText(byDay('2027-01-30'))).toBeNull()
        expect(winnerText(byDay('2027-01-28'))).toBe('Nobody did this map.')
    })

    it('gives the own place, and nothing signed out', () => {
        expect(ownResult(byDay('2027-02-01').me)).toBe('You: #4')
        expect(ownResult(byDay('2027-01-30').me)).toBe('You: not done')
        expect(ownResult({ done: true, place: null })).toBe('You: done')
        expect(ownResult(null)).toBeNull()
    })
})

describe('isDay', () => {
    it('takes only a day of the calendar', () => {
        expect(isDay('2027-02-02')).toBe(true)
        for (const day of ['2027-02-30', '2027-2-2', 'today', '']) expect(isDay(day)).toBe(false)
    })
})
