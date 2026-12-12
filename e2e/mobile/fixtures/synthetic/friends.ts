import type { Server } from '../../../../app/utils/server-utils'
import type { SyncMe } from '../../../../app/utils/syncMe'
import { ROLE } from '../../../../app/utils/roles'
import type { FixtureSet } from '../types'
import { documentationIp, person, syntheticMap } from './people'
import { sessionRoutes } from './session'

const SERVER_IDS = ['00000000-0000-4000-c000-000000000001', '00000000-0000-4000-c000-000000000002']

function server(index: number, players: number[]): Server {
    return {
        id: SERVER_IDS[index],
        ip: documentationIp(index),
        hostname: `[UTBT.NET] - BunnyTrack Certified Server #${index + 1}`,
        hostport: 7777,
        map_name: syntheticMap(index),
        player_count: players.length,
        max_players: 12,
        spectators: 0,
        time_limit_minutes: 0,
        remaining_time_seconds: 0,
        goal_team_score: 0,
        red_team_score: 0,
        blue_team_score: 0,
        certified_records: true,
        ruleset: 'certified',
        region: 'Germany',
        tournament: false,
        password_protected: false,
        sync_group: null,
        players: players.map(index => ({
            id: person(index).id,
            name: person(index).alias,
            alias: person(index).alias,
            ping: 40 + index,
            time: 600,
            team: 0,
            deaths: 0,
            is_spectator: false,
            active_title: null,
        })),
    }
}

export const FRIENDS_SERVERS: Server[] = [server(0, [1, 5]), server(1, [2])]

const named = (index: number) => ({ id: person(index).id, name: person(index).alias })

export const FRIENDS_SYNC_ME: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [
        {
            ...named(1), trusts_you: true, join: 'join',
            playing: { server_id: SERVER_IDS[0], map_name: syntheticMap(0), spectator: false },
        },
        {
            ...named(2), trusts_you: false, join: 'ask',
            playing: { server_id: SERVER_IDS[1], map_name: syntheticMap(1), spectator: false },
        },
        { ...named(3), trusts_you: true, join: null, playing: null },
        { ...named(4), trusts_you: false, join: null, playing: null },
    ],
    added_you: [named(6), named(7)],
    blocked: [named(8)],
}

export const FRIENDS_SIGNED_IN_SET: FixtureSet = {
    name: 'friends-signed-in',
    routes: [
        ...sessionRoutes(ROLE.USER),
        { host: 'api', path: '/sync/me', reply: { json: FRIENDS_SYNC_ME } },
        { host: 'gateway', path: '/server-info', reply: { json: FRIENDS_SERVERS } },
    ],
}
