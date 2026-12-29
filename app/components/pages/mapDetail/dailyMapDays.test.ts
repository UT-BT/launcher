import { afterEach, describe, expect, it, vi } from 'vitest'
import { dailyMapFixture, type DailyMapFixtureName } from '@/app/utils/fixtures/dailyMapFixtures'
import { dailyMapDays, loadDailyMapDays, runningDay } from './dailyMapDays'

const { days } = dailyMapFixture('mapDays')
const [NEWEST, FIRST] = days.map(({ day }) => day)

describe('dailyMapDays', () => {
    it('names each day, its players and its winner, newest first', () => {
        expect(dailyMapDays(days, null)).toMatchObject([
            { day: NEWEST, label: 'Tue, Feb 15, 2028', players: '3 players', today: false, winner: null },
            { day: FIRST, label: 'Tue, Feb 2, 2027', players: '14 players', today: false, winner: { user_id: '101', alias: 'Alpha' } },
        ])
    })

    it('marks the running day alone, and gives it no winner yet', () => {
        const winner = days[1].winner
        const [running, past] = dailyMapDays([{ ...days[0], winner }, days[1]], NEWEST)
        expect(running).toMatchObject({ today: true, winner: null })
        expect(past).toMatchObject({ today: false, winner: { alias: 'Alpha' } })
    })

    it('says one player', () => {
        expect(dailyMapDays([{ ...days[0], players: 1 }], null)[0].players).toBe('1 player')
    })
})

describe('runningDay', () => {
    it('is the live day only', () => {
        const live = dailyMapFixture('todayLive')
        expect(runningDay(live)).toBe(live.day!.day)
        expect(runningDay(dailyMapFixture('todayCancelled'))).toBeNull()
        expect(runningDay(dailyMapFixture('todayNone'))).toBeNull()
    })
})

describe('loadDailyMapDays', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    function serve(map: DailyMapFixtureName, today: () => Response) {
        const asked: string[] = []
        vi.stubGlobal('fetch', async (input: string | URL) => {
            const { pathname } = new URL(String(input))
            asked.push(pathname)
            return pathname.endsWith('/today') ? today() : Response.json({ success: true, data: dailyMapFixture(map) })
        })
        return asked
    }

    const live = dailyMapFixture('todayLive')
    const runningOn = (day: string, next: string) => () =>
        Response.json({ success: true, data: { ...live, day: { ...live.day!, day }, next_starts_at: `${next}T18:00:00+00:00` } })

    it('marks the day the server calls live', async () => {
        serve('mapDays', runningOn(NEWEST, '2028-02-16'))
        expect((await loadDailyMapDays('', 'CTF-BT-Example')).map(({ today }) => today)).toEqual([true, false])
    })

    it('marks no day while another map is live', async () => {
        serve('mapDays', runningOn('2028-02-16', '2028-02-17'))
        expect((await loadDailyMapDays('', 'CTF-BT-Example')).some(({ today }) => today)).toBe(false)
    })

    it('never shows a day that has not started', async () => {
        serve('mapDays', runningOn('2028-02-14', NEWEST))
        expect((await loadDailyMapDays('', 'CTF-BT-Example')).map(({ day }) => day)).toEqual([FIRST])
    })

    it('never shows an upcoming day while no map is live', async () => {
        const none = { ...dailyMapFixture('todayNone'), next_starts_at: `${FIRST}T18:00:00+00:00` }
        serve('mapDays', () => Response.json({ success: true, data: none }))
        expect(await loadDailyMapDays('', 'CTF-BT-Example')).toEqual([])
    })

    it('keeps the days when the running day cannot be read', async () => {
        serve('mapDays', () => new Response('{}', { status: 500 }))
        expect((await loadDailyMapDays('', 'CTF-BT-Example')).map(({ today }) => today)).toEqual([false, false])
    })

    it('asks for nothing more on a map that never was Map of the Day', async () => {
        const asked = serve('mapDaysEmpty', runningOn(NEWEST, '2028-02-16'))
        expect(await loadDailyMapDays('', 'CTF-BT-ExampleSix')).toEqual([])
        expect(asked).toEqual(['/v2/daily-map/maps/CTF-BT-ExampleSix'])
    })
})
