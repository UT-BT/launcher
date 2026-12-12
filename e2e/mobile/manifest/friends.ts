import { VIEWER } from '../fixtures/synthetic/people'
import { signedInStorage } from '../fixtures/synthetic/session'
import { heading, shows, steps } from './steps'
import type { MobileRouteEntry } from './types'

export const friends: MobileRouteEntry = {
    view: 'friends',
    tier: 'public',
    path: '/friends',
    fixtures: 'friends',
    decorative: [],
    ready: steps(heading('Friends'), shows(page => page.getByRole('button', { name: 'Continue with Discord' }))),
}

export const friendsSignedIn: MobileRouteEntry = {
    view: 'friends',
    id: 'friends:signed-in',
    tier: 'role-gated',
    path: '/friends',
    fixtures: 'friends-signed-in',
    decorative: [],
    storage: signedInStorage(VIEWER),
    ready: steps(
        heading('Friends'),
        shows(page => page.getByRole('radiogroup', { name: 'Who can join you' })),
        shows(page => page.getByRole('list', { name: 'Friends' })),
    ),
}
