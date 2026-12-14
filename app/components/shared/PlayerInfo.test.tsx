import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { FRIEND_TAG, PlayerInfo, isPlayerLinkable } from './PlayerInfo'

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const render = (props: Parameters<typeof PlayerInfo>[0]) =>
    renderToStaticMarkup(<ThemeProvider><PlayerInfo {...props} /></ThemeProvider>)

const TITLE = { name: 'Speed Demon', rarity: 3 as const, color_r: 200, color_g: 120, color_b: 40 }

describe('isPlayerLinkable', () => {
    it('is true for a Discord player id, as a string or a number', () => {
        expect(isPlayerLinkable('260007417478250497')).toBe(true)
        expect(isPlayerLinkable(260007417478250)).toBe(true)
    })

    it('is false without a user id', () => {
        expect(isPlayerLinkable(undefined)).toBe(false)
        expect(isPlayerLinkable()).toBe(false)
    })

    it('is false for an id of 5 characters or fewer, such as a string-only author or a bot', () => {
        expect(isPlayerLinkable('12345')).toBe(false)
        expect(isPlayerLinkable(42)).toBe(false)
        expect(isPlayerLinkable('')).toBe(false)
    })

    it('is true from 6 characters on', () => {
        expect(isPlayerLinkable('123456')).toBe(true)
    })

    it('is false for a player id when the display is not interactive', () => {
        expect(isPlayerLinkable('260007417478250497', false)).toBe(false)
    })

    it('is interactive by default, as PlayerInfo is', () => {
        expect(isPlayerLinkable('260007417478250497')).toBe(isPlayerLinkable('260007417478250497', true))
    })
})

describe('the Friend tag', () => {
    it('reads Friend', () => {
        expect(FRIEND_TAG).toBe('Friend')
    })

    it('follows the name as text in the name line, above the title', () => {
        const markup = render({ userId: '260007417478250497', alias: 'AmberFox', title: TITLE, friend: true })
        expect(text(markup)).toBe('AmberFox Friend Speed Demon')
        expect(markup).toMatch(/>AmberFox<\/span>[^]*data-friend-tag[^>]*>Friend<\/span><\/div>[^]*Speed Demon/)
    })

    it('never truncates or shrinks, so a long name truncates first', () => {
        const markup = render({ userId: '260007417478250497', alias: 'AVeryLongPlayerNameThatGoesOnAndOn', friend: true })
        const tag = markup.match(/<span class="([^"]*)" data-friend-tag/)![1].split(' ')
        expect(tag).toEqual(expect.arrayContaining(['shrink-0', 'whitespace-nowrap']))
        expect(tag).not.toContain('truncate')
        expect(markup).toMatch(/<span class="[^"]*\btruncate\b[^"]*">AVeryLongPlayerNameThatGoesOnAndOn<\/span>/)
        expect(markup).toMatch(/<div class="[^"]*\bmin-w-0\b[^"]*"><span class="[^"]*\btruncate\b/)
    })

    it('uses the accent colour like the You badge uses its own', () => {
        const tag = render({ userId: '260007417478250497', alias: 'AmberFox', friend: true }).match(/<span class="([^"]*)" data-friend-tag/)![1]
        expect(tag).toContain('text-accent-300')
        expect(tag).toContain('bg-accent-500/20')
        expect(tag).toContain('border-accent-500/30')
    })

    it('shows with the name alone and without a profile link', () => {
        expect(text(render({ userId: '260007417478250497', alias: 'AmberFox', friend: true, presentation: 'name', interactive: false }))).toBe('AmberFox Friend')
    })

    it('is absent by default and when friend is false', () => {
        expect(render({ userId: '260007417478250497', alias: 'AmberFox' })).not.toContain('data-friend-tag')
        expect(text(render({ userId: '260007417478250497', alias: 'AmberFox', friend: false }))).toBe('AmberFox')
    })
})
