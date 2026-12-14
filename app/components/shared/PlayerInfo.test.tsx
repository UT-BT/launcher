import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { FRIEND_LABEL, PlayerInfo, isPlayerLinkable } from './PlayerInfo'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children, className }: { content: ReactNode; children: ReactNode; className?: string }) => <span data-tooltip={String(content)} className={className}>{children}</span>,
}))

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

describe('the Friend icon', () => {
    const ICON = '<span role="img" aria-label="Friend" class="inline-flex" data-friend-icon="true">'
    const ICON_AFTER_NAME = /<span class="[^"]*\btruncate\b[^"]*">AmberFox<\/span><span data-tooltip="Friend" class="shrink-0"><span role="img" aria-label="Friend"[^>]*data-friend-icon="true"><svg[^]*?<\/svg><\/span><\/span><\/div>/

    it('is named Friend', () => {
        expect(FRIEND_LABEL).toBe('Friend')
    })

    it('follows the name in the name line, above the title, as an icon with a Friend tooltip and no text', () => {
        const markup = render({ userId: '260007417478250497', alias: 'AmberFox', title: TITLE, friend: true })
        expect(text(markup)).toBe('AmberFox Speed Demon')
        expect(markup).toMatch(ICON_AFTER_NAME)
        expect(markup.indexOf(ICON)).toBeLessThan(markup.indexOf('Speed Demon'))
        expect(markup.indexOf(ICON)).toBeGreaterThan(markup.indexOf('<img'))
    })

    it('never shrinks, so a long name truncates first', () => {
        const markup = render({ userId: '260007417478250497', alias: 'AVeryLongPlayerNameThatGoesOnAndOn', friend: true })
        expect(markup).toContain(`<span data-tooltip="Friend" class="shrink-0">${ICON}`)
        expect(markup).toMatch(/<span class="[^"]*\btruncate\b[^"]*">AVeryLongPlayerNameThatGoesOnAndOn<\/span>/)
        expect(markup).toMatch(/<div class="[^"]*\bmin-w-0\b[^"]*"><span class="[^"]*\btruncate\b/)
    })

    it('uses the accent colour and grows with the name size', () => {
        const svgOf = (size: 'sm' | 'md' | 'lg' | 'xl') => render({ userId: '260007417478250497', alias: 'AmberFox', friend: true, size }).match(/data-friend-icon="true"><svg([^>]*)>/)![1]
        expect(svgOf('sm')).toContain('text-accent-300')
        expect(svgOf('sm')).toContain('width:13px')
        expect(svgOf('md')).toContain('width:14px')
        expect(svgOf('lg')).toContain('width:16px')
        expect(svgOf('xl')).toContain('width:18px')
    })

    it('shows with the name alone and without a profile link', () => {
        const markup = render({ userId: '260007417478250497', alias: 'AmberFox', friend: true, presentation: 'name', interactive: false })
        expect(markup).toMatch(ICON_AFTER_NAME)
        expect(text(markup)).toBe('AmberFox')
    })

    it('is absent by default and when friend is false', () => {
        expect(render({ userId: '260007417478250497', alias: 'AmberFox' })).not.toContain('data-friend-icon')
        expect(render({ userId: '260007417478250497', alias: 'AmberFox', friend: false })).not.toContain('aria-label="Friend"')
    })
})
