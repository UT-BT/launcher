import { communityRecapFixture, recapFixture, recapStatusFixture } from '../../../../app/utils/fixtures/recapFixtures'
import { ok, type FixtureSet } from '../types'

export const RECAP_YEAR = 2026

export const RECAP_PLAYER = recapFixture('full')

export const RECAP_SET: FixtureSet = {
    name: 'recap',
    routes: [
        { host: 'api', path: '/recap/status', reply: ok({ status: { ...recapStatusFixture('status-live'), me: null } }) },
        { host: 'api', path: `/recap/${RECAP_YEAR}`, reply: ok({ recap: communityRecapFixture('community-2026') }) },
        { host: 'api', path: `/recap/${RECAP_YEAR}/${RECAP_PLAYER.player.id}`, reply: ok({ recap: RECAP_PLAYER }) },
    ],
}
