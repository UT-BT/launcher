import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import type { Server } from '@/app/utils/server-utils'
import type { SyncFriend, SyncMe } from '@/app/utils/syncMe'
import { OWN_OFF_HINT } from '@/app/utils/friendJoin'
import type { FriendJoinControl } from '@/app/components/friends/FriendBits'
import { BLOCKED_LINE, FRIENDS_LINE, NO_ADDED_YOU, NO_BLOCKED, NO_FRIENDS, nearCap, whereLine } from '@/app/components/friends/FriendsLists'
import { MODE_APPLIES_LINE } from '@/app/components/friends/WhoCanJoinYou'
import { FriendsContent, SIGNED_OUT_LINE, withKnownPings, type FriendsContentProps } from './FriendsPage'

function server(id: string, overrides: Partial<Server> = {}): Server {
    return {
        id, ip: '192.0.2.1', hostname: `[UTBT.NET] - BunnyTrack Certified Server #${id}`, hostport: 7777, map_name: 'CTF-BT-TestSkyline',
        player_count: 1, max_players: 12, spectators: 0, time_limit_minutes: 0, remaining_time_seconds: 0, goal_team_score: 0,
        red_team_score: 0, blue_team_score: 0, certified_records: true, ruleset: 'certified', region: null, tournament: false,
        password_protected: false, players: [], ...overrides,
    }
}

const ANN: SyncFriend = {
    id: '900000000000000001', name: 'AmberFox', trusts_you: true, join: 'join',
    playing: { server_id: '1', map_name: 'CTF-BT-TestSkyline', spectator: false },
}
const BOB: SyncFriend = {
    id: '900000000000000002', name: 'BasaltFox', trusts_you: false, join: 'ask',
    playing: { server_id: '2', map_name: 'CTF-BT-TestFoundry', spectator: true },
}
const CAT: SyncFriend = { id: '900000000000000003', name: 'CinderFox', trusts_you: false, join: null, playing: null }

const FULL: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [ANN, BOB, CAT],
    added_you: [{ id: '900000000000000004', name: 'DeltaFox' }],
    blocked: [{ id: '900000000000000005', name: 'EmberFox' }],
}

const EMPTY: SyncMe = { mode: 2, max_list: 100, friends: [], added_you: [], blocked: [] }

const SERVERS = [server('1'), server('2', { map_name: 'CTF-BT-TestFoundry' })]

const control = (overrides: Partial<FriendJoinControl> = {}): FriendJoinControl => ({
    ownOff: false, ready: true, pending: null, status: null, onJoin: () => undefined, ...overrides,
})

function render(overrides: Partial<FriendsContentProps> = {}): string {
    const props: FriendsContentProps = {
        accessToken: 'token-1',
        selfId: '900000000000000009',
        data: FULL,
        loaded: true,
        error: null,
        servers: SERVERS,
        join: null,
        savingMode: false,
        sectionErrors: {},
        actions: { busy: null, act: () => undefined },
        onModeChange: () => undefined,
        ...overrides,
    }
    return renderToStaticMarkup(<ThemeProvider><FriendsContent {...props} /></ThemeProvider>)
}

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim()

describe('the Friends page', () => {
    it('signed out shows the sign-in prompt and no lists', () => {
        const markup = render({ accessToken: null, data: null, loaded: false })
        expect(text(markup)).toContain(SIGNED_OUT_LINE)
        expect(text(markup)).toContain('Continue with Discord')
        expect(markup).not.toContain('radiogroup')
    })

    it('shows a skeleton until the first read lands', () => {
        expect(render({ data: null, loaded: false })).toContain('aria-busy="true"')
    })

    it('empty lists say so', () => {
        const page = text(render({ data: EMPTY }))
        for (const line of [NO_FRIENDS, NO_ADDED_YOU, NO_BLOCKED, FRIENDS_LINE, BLOCKED_LINE, MODE_APPLIES_LINE]) {
            expect(page).toContain(line)
        }
    })

    it('full lists show every person, where friends play and what they can do', () => {
        const markup = render()
        const page = text(markup)
        for (const name of ['AmberFox', 'BasaltFox', 'CinderFox', 'DeltaFox', 'EmberFox']) expect(page).toContain(name)
        expect(page).toContain('Added you too')
        expect(page).toContain('Playing TestSkyline on Certified #1')
        expect(page).toContain('Spectating TestFoundry on Certified #2')
        expect(page).toContain('Not playing now')
        expect(page).toContain('Add back')
        expect(page).toContain('Unblock')
        expect(markup.match(/aria-label="Remove /g)).toHaveLength(3)
        expect(markup).toContain('role="radio" aria-checked="true"')
        expect(page).toContain('Friends join; others ask')
    })

    it('a read error keeps the lists and shows its message', () => {
        const page = text(render({ error: "Friends can't be changed right now. Try again in a minute." }))
        expect(page).toContain("Friends can't be changed right now. Try again in a minute.")
        expect(page).toContain('AmberFox')
    })

    it('a first read that failed shows only the message', () => {
        const page = text(render({ data: null, loaded: true, error: "Friends can't be reached right now. Try again in a minute." }))
        expect(page).toBe("Friends can't be reached right now. Try again in a minute.")
    })

    it('write errors show in their section', () => {
        const page = text(render({ sectionErrors: { mode: 'Too many changes.', friends: 'Your Friends list is full.' } }))
        expect(page).toContain('Too many changes.')
        expect(page).toContain('Your Friends list is full.')
    })

    it('the web shows no Join', () => {
        const markup = render({ join: null })
        expect(markup).not.toContain('data-friend-join')
    })

    it('desktop shows Join and Ask for friends with join set', () => {
        const markup = render({ join: control() })
        expect(markup).toContain('aria-label="Join AmberFox"')
        expect(markup).toContain('aria-label="Ask BasaltFox"')
        expect(markup).not.toContain('Join CinderFox')
        expect(markup).not.toContain(OWN_OFF_HINT)
    })

    it('your own Off disables Join and says why', () => {
        const markup = render({ join: control({ ownOff: true }), data: { ...FULL, mode: 4 } })
        expect(markup).toMatch(/<button[^>]*aria-label="Join AmberFox"[^>]*disabled=""/)
        expect(markup).toMatch(/<button[^>]*aria-label="Ask BasaltFox"[^>]*disabled=""/)
        expect(text(markup)).toContain(OWN_OFF_HINT)
    })

    it('says what happens after a Join', () => {
        const markup = render({ join: control({ status: { friendId: BOB.id, line: "Asking BasaltFox: they'll see it between runs", failed: false } }) })
        expect(text(markup)).toContain("Asking BasaltFox: they'll see it between runs")
    })

    it('counts the list only near the cap', () => {
        expect(nearCap(3, 100)).toBe(false)
        expect(nearCap(90, 100)).toBe(true)
        expect(nearCap(90, null)).toBe(false)
        expect(text(render())).not.toContain('of 100')
        const many = Array.from({ length: 95 }, (_, i) => ({ ...CAT, id: String(1000 + i), name: `P${i}` }))
        expect(text(render({ data: { ...FULL, friends: many } }))).toContain('95 of 100')
    })
})

describe('whereLine', () => {
    it('falls back to the map when the server is not listed', () => {
        expect(whereLine({ server_id: 'gone', map_name: 'CTF-BT-TestSkyline', spectator: false }, [])).toBe('Playing TestSkyline')
    })
})

describe('withKnownPings', () => {
    it('keeps the last ping of each address', () => {
        const next = withKnownPings([server('1'), server('2', { ip: '192.0.2.2' })], [server('1', { ping: 40 })])
        expect(next.map(entry => entry.ping)).toEqual([40, undefined])
    })
})
