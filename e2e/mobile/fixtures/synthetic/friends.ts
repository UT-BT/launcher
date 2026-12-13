import type { SyncMe } from '../../../../app/utils/syncMe'
import type { FixtureRoute } from '../types'
import { person, syntheticMap } from './people'

const SERVER_IDS = ['00000000-0000-4000-c000-000000000001', '00000000-0000-4000-c000-000000000002']

const named = (index: number) => ({ id: person(index).id, name: person(index).alias })

export const FRIENDS_SYNC_ME: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [
        { ...named(1), playing: { server_id: SERVER_IDS[0], map_name: syntheticMap(0), spectator: false } },
        { ...named(2), playing: { server_id: SERVER_IDS[1], map_name: syntheticMap(1), spectator: false } },
        { ...named(3), playing: null },
        { ...named(4), playing: null },
    ],
    requests: {
        received: [named(6), named(7)],
        sent: [named(5)],
    },
    blocked: [named(8)],
    joinable: [],
}

export const FRIENDS_SYNC_ME_ROUTE: FixtureRoute = { host: 'api', path: '/sync/me', reply: { json: FRIENDS_SYNC_ME } }
