import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { SyncMode } from '@/app/utils/syncMe'
import { BlockedPlayersRow, SyncPrivacySetting } from './FriendsSettings'

const render = (mode: SyncMode, error: string | null = null) => renderToStaticMarkup(
    <SyncPrivacySetting mode={mode} saving={false} error={error} onChange={() => undefined} />,
)

const checked = (markup: string) => [...markup.matchAll(/<button[^>]*role="radio"[^>]*aria-checked="true"[^>]*>.*?<\/button>/g)]
    .map(match => match[0].match(/data-option-label="true"[^>]*>([^<]+)</)?.[1])

const modeLine = (markup: string) => markup.match(/data-mode-line="[^"]*"[^>]*>([^<]+)</)?.[1]?.replaceAll('&#x27;', "'")

describe('Sync Privacy in Settings', () => {
    it('is called Sync Privacy, as its title and its radio group', () => {
        const markup = render(2)
        expect(markup).toContain('Sync Privacy')
        expect(markup).toContain('role="radiogroup" aria-label="Sync Privacy"')
        expect(markup).not.toMatch(/who can join you/i)
    })

    it('offers the four options, each with its own line', () => {
        const markup = render(2)
        for (const text of [
            'Open', 'Anyone can join you without asking.',
            'Ask', 'Friends join without asking. Anyone else asks first.',
            'Friends only', 'Only friends can see you and join you.',
            'Off', 'Nobody can see you or join you.',
        ]) expect(markup).toContain(text)
    })

    it.each([
        [1, 'Open', 'Anyone in your synced group joins you straight away.'],
        [2, 'Ask', 'Friends join you straight away. Anyone else asks, and you see it between runs.'],
        [3, 'Friends only', 'Only your friends see you in the group, and they join you straight away.'],
        [4, 'Off', "Nobody in the group sees you or joins you, and friends don't see you online or in game."],
    ] as const)('mode %i checks %s and the line under it follows', (mode, label, line) => {
        const markup = render(mode)
        expect(checked(markup)).toEqual([label])
        expect(modeLine(markup)).toBe(line)
    })

    it('describes an unknown mode as Open, the default for a new player', () => {
        expect(modeLine(render(0 as SyncMode))).toBe('Anyone in your synced group joins you straight away.')
    })

    it('shows a failed save in place', () => {
        expect(render(2, "Friends can't be changed right now. Try again in a minute.")).toContain("Friends can&#x27;t be changed right now. Try again in a minute.")
    })
})

describe('Blocked players in Settings', () => {
    it.each([
        [0, 'You haven&#x27;t blocked anyone.'],
        [1, 'You block 1 player.'],
        [3, 'You block 3 players.'],
    ])('counts %i', (count, line) => {
        const markup = renderToStaticMarkup(<BlockedPlayersRow count={count} onManage={() => undefined} />)
        expect(markup).toContain(line)
        expect(markup).toContain('Manage in Friends')
    })
})
