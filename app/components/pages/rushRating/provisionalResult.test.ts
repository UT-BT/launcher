import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RushPeriodState } from '@/app/utils/api'
import { rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import { loadProvisionalResult } from './provisionalResult'

function serve({ waiting = true, state = 'provisional' }: { waiting?: boolean; state?: RushPeriodState }) {
  const asked: string[] = []
  vi.stubGlobal('fetch', async (input: string | URL) => {
    const { pathname } = new URL(String(input))
    asked.push(pathname)
    const data = pathname.endsWith('/winners')
      ? rushRatingFixture(waiting ? 'winnersProvisional' : 'winners')
      : { ...rushRatingFixture('periodMonthProvisional'), state }
    return Response.json({ success: true, data })
  })
  return asked
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('loadProvisionalResult', () => {
  it('names the likely winner while the period is provisional', async () => {
    const asked = serve({})
    expect(await loadProvisionalResult('token', 'month')).toMatchObject({
      alias: 'Alpha',
      period: '2027-01',
      value: 1926.4,
    })
    expect(asked).toEqual(['/v2/rush/winners', '/v2/rush/periods/2027-01'])
  })

  it('names nobody once the period is final, even before the award is listed', async () => {
    serve({ state: 'final' })
    expect(await loadProvisionalResult('token', 'month')).toBeNull()
  })

  it('asks for nothing more when no period waits for its award', async () => {
    const asked = serve({ waiting: false })
    expect(await loadProvisionalResult('token', 'month')).toBeNull()
    expect(asked).toEqual(['/v2/rush/winners'])
  })
})
