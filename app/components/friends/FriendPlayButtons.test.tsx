import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import type { SyncMe } from '@/app/utils/syncMe'
import { usableAction } from '@/app/components/shared/SplitActionButton'
import { friendPlayActions, type FriendPlay } from './FriendPlayButtons'
import { FriendsTab } from './FriendsDockPanel'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => <span data-tooltip={String(content)}>{children}</span>,
}))

const DATA: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [
        { id: '900000000000000001', name: 'Ann', playing: { server_id: 'srv-1', map_name: 'CTF-BT-Their', spectator: false }, online: false },
        { id: '900000000000000002', name: 'Bob', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Other', spectator: true }, online: false },
        { id: '900000000000000003', name: 'Cat', playing: null, online: false },
    ],
    requests: { received: [], sent: [] },
    blocked: [],
    joinable: [{ id: '900000000000000001', answer: 'play' }],
}

const PLAY: FriendPlay = { disabledReason: null, ownOff: false, onPlay: () => {}, onWatch: () => {} }

const render = (play: FriendPlay | null, data: SyncMe = DATA) => renderToStaticMarkup(
    <ThemeProvider>
        <FriendsTab data={data} busy={new Set()} write={() => {}} play={play} />
    </ThemeProvider>,
)

const buttons = (markup: string) => [...markup.matchAll(/<button[^>]*>/g)].map(match => ({
    label: match[0].match(/aria-label="([^"]+)"/)?.[1] ?? '',
    disabled: /\sdisabled=""/.test(match[0]),
}))

const labels = (markup: string) => buttons(markup).map(button => button.label).filter(Boolean)

const ANN = DATA.friends[0]

const menu = (play: FriendPlay, busy = false, joinable = true) =>
    friendPlayActions(ANN, play, busy, joinable).map(action => `${action.name ?? action.label}${usableAction(action) ? '' : ' (disabled)'}`)

const NOT_JOINABLE: SyncMe = { ...DATA, joinable: [] }

describe('dock friend rows on the desktop app', () => {
    it('offer one Play button with Watch in its menu to a friend playing, Watch alone to one spectating, and neither to one not playing', () => {
        expect(labels(render(PLAY))).toEqual([
            'Play with Ann', 'Join options for Ann', 'More actions for Ann',
            'Watch Bob', 'More actions for Bob',
            'More actions for Cat',
        ])
        expect(menu(PLAY)).toEqual(['Play with Ann', 'Watch Ann'])
    })

    it('lead with Watch while your own Sync Privacy is Off, keeping Play disabled with its reason in the menu and the Settings hint below', () => {
        const markup = render({ ...PLAY, ownOff: true })
        expect(labels(markup).slice(0, 2)).toEqual(['Watch Ann', 'Join options for Ann'])
        expect(buttons(markup).find(button => button.label === 'Watch Ann')?.disabled).toBe(false)
        expect(menu({ ...PLAY, ownOff: true })).toEqual(['Play with Ann (disabled)', 'Watch Ann'])
        expect(friendPlayActions(ANN, { ...PLAY, ownOff: true }, false, true)[0].disabledReason).toBe('Your Sync Privacy is Off, so you can\'t play together.')
        expect(markup.match(/data-own-off-hint/g)).toHaveLength(1)
        expect(markup).toContain('Change it in Settings › Friends')
    })

    it('show no hint while your Sync Privacy is on', () => {
        expect(render(PLAY)).not.toContain('data-own-off-hint')
    })

    it('disable the button and its menu while the game cannot start, saying why', () => {
        const markup = render({ ...PLAY, disabledReason: 'No valid UT99 installation found' })
        expect(buttons(markup).filter(button => /^(Play|Watch|Join options)/.test(button.label)).every(button => button.disabled)).toBe(true)
        expect(markup).toContain('data-tooltip="No valid UT99 installation found"')
    })

    it('keep Play while a change to that friend is saving, and only Watch waits', () => {
        expect(menu(PLAY, true)).toEqual(['Play with Ann', 'Watch Ann (disabled)'])
    })

    it('show Not joinable, disabled with its reason, for a friend you cannot join right now, and lead with Watch', () => {
        const markup = render(PLAY, NOT_JOINABLE)
        expect(labels(markup).slice(0, 2)).toEqual(['Watch Ann', 'Join options for Ann'])
        expect(buttons(markup).find(button => button.label === 'Watch Ann')?.disabled).toBe(false)
        expect(menu(PLAY, false, false)).toEqual(['Not joinable (disabled)', 'Watch Ann'])
        const [play] = friendPlayActions(ANN, PLAY, false, false)
        expect(play.label).toBe('Not joinable')
        expect(play.disabledReason).toBe('Nobody here can be joined right now.')
    })

    it('never run Play for a friend you cannot join, even when the game could start', () => {
        const onPlay = vi.fn()
        const [play] = friendPlayActions(ANN, { ...PLAY, onPlay }, false, false)
        expect(usableAction(play)).toBe(false)
        expect(menu(PLAY, false, true)).toEqual(['Play with Ann', 'Watch Ann'])
    })

    it('say your Sync Privacy is Off before saying the friend cannot be joined', () => {
        const [play] = friendPlayActions(ANN, { ...PLAY, ownOff: true }, false, false)
        expect(play.label).toBe('Play')
        expect(play.disabledReason).toBe('Your Sync Privacy is Off, so you can\'t play together.')
    })

    it('say the friend cannot be joined before saying the game cannot start', () => {
        const [play] = friendPlayActions(ANN, { ...PLAY, disabledReason: 'No valid UT99 installation found' }, false, false)
        expect(play.disabledReason).toBe('Nobody here can be joined right now.')
    })
})

describe('dock friend rows on the web and phones', () => {
    it('show neither Play nor Watch, nor the hint', () => {
        const markup = render(null, { ...DATA, mode: 4 })
        expect(labels(markup)).toEqual(['More actions for Ann', 'More actions for Bob', 'More actions for Cat'])
        expect(markup).not.toContain('data-own-off-hint')
    })
})
