import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import type { SyncFriend, SyncMe } from '@/app/utils/syncMe'
import { FriendsTab, dockSummary } from './FriendsDockPanel'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ children }: { content: ReactNode; children: ReactNode }) => <>{children}</>,
}))

const ON_A_SERVER = { server_id: 'srv-1', map_name: 'CTF-BT-Their', spectator: false }

const friend = (id: number, name: string, where: 'playing' | 'online' | 'offline'): SyncFriend => ({
    id: `90000000000000${String(id).padStart(4, '0')}`,
    name,
    playing: where === 'playing' ? ON_A_SERVER : null,
    online: where !== 'offline',
})

const withFriends = (...friends: SyncFriend[]): SyncMe => ({
    mode: 2,
    max_list: 100,
    friends,
    requests: { received: [], sent: [] },
    blocked: [],
    joinable: [],
})

const render = (data: SyncMe) => renderToStaticMarkup(
    <ThemeProvider>
        <FriendsTab data={data} busy={new Set()} write={() => {}} play={null} />
    </ThemeProvider>,
)

const sections = (markup: string) => [...markup.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map(match => match[1])

const listed = (markup: string, list: string) => {
    const body = markup.match(new RegExp(`<ul aria-label="${list}">(.*?)</ul>`))?.[1] ?? ''
    return [...body.matchAll(/data-person="(\d+)"/g)].map(match => match[1])
}

const lineOf = (markup: string, id: string) =>
    markup.match(new RegExp(`data-person="${id}".*?data-person-line="true"[^>]*>([^<]+)<`))?.[1]

describe('the dock summary', () => {
    it.each([
        [[2, 1, 9], '2 playing · 1 online · 9 friends'],
        [[2, 0, 3], '2 playing · 3 friends'],
        [[0, 1, 1], '1 online · 1 friend'],
        [[0, 0, 4], '4 friends'],
        [[1, 0, 1], '1 playing · 1 friend'],
    ] as const)('counts %j as %s, leaving out the parts that are zero', ([playing, online, total], summary) => {
        const friends = [
            ...Array.from({ length: playing }, (_, i) => friend(i, `P${i}`, 'playing')),
            ...Array.from({ length: online }, (_, i) => friend(100 + i, `O${i}`, 'online')),
            ...Array.from({ length: total - playing - online }, (_, i) => friend(200 + i, `F${i}`, 'offline')),
        ]
        expect(dockSummary(withFriends(...friends))).toBe(summary)
    })

    it('reads nothing yet as no friends', () => {
        expect(dockSummary(null)).toBe('0 friends')
    })
})

describe('the Friends tab', () => {
    const ann = friend(1, 'Ann', 'playing')
    const bob = friend(2, 'Bob', 'online')
    const cat = friend(3, 'Cat', 'offline')
    const dan = friend(4, 'Dan', 'online')

    it('lists Playing now, then Online, then Offline, each in the order the service sent', () => {
        const markup = render(withFriends(ann, dan, bob, cat))

        expect(sections(markup)).toEqual(['Playing now', 'Online', 'Offline'])
        expect(listed(markup, 'Playing now')).toEqual([ann.id])
        expect(listed(markup, 'Online')).toEqual([dan.id, bob.id])
        expect(listed(markup, 'Offline')).toEqual([cat.id])
    })

    it('says a friend online is in the launcher, a friend playing where, and nothing for a friend offline', () => {
        const markup = render(withFriends(ann, bob, cat))

        expect(lineOf(markup, bob.id)).toBe('In the launcher')
        expect(lineOf(markup, ann.id)).toBe('Their')
        expect(markup).not.toMatch(new RegExp(`data-person="${cat.id}"[^]*?data-person-line`))
    })

    it('leaves out a section with nobody in it', () => {
        expect(sections(render(withFriends(bob)))).toEqual(['Online'])
        expect(sections(render(withFriends(ann, cat)))).toEqual(['Playing now', 'Offline'])
    })
})
