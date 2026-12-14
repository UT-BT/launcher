import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { SPECTATOR_BOT_ID, SPECTATOR_BOT_STREAM, type ServerPlayer } from '@/app/utils/server-utils'
import { SPECTATOR_BOT_NAME, SpectatorRows, spectatorListTitle } from './SpectatorList'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => <span data-tooltip={String(content)}>{children}</span>,
}))

const opened: string[] = []

vi.mock('@/app/platform', () => ({ openExternal: (url: string) => opened.push(url) }))

vi.mock('@/app/components/ui/dropdown-menu', () => ({
    DropdownMenuItem: ({ children, onSelect, ...props }: { children: ReactNode; onSelect: () => void }) => {
        onSelect()
        return <div role="menuitem" {...props}>{children}</div>
    },
}))

const person = (id: string, name: string): ServerPlayer => ({
    id, name, alias: name, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: true, active_title: null,
})

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const render = (spectators: ServerPlayer[], friendIds: ReadonlySet<string> | null = null) =>
    renderToStaticMarkup(<ThemeProvider><SpectatorRows spectators={spectators} friendIds={friendIds} /></ThemeProvider>)

describe('the spectator list', () => {
    it('heads the names with how many watch, singular for one', () => {
        expect(spectatorListTitle(1)).toBe('1 spectator')
        expect(spectatorListTitle(3)).toBe('3 spectators')
    })

    it('lists every spectator by name', () => {
        const markup = render([person('900000000000000001', 'AmberFox'), person('900000000000000002', 'Basalt')])
        expect(text(markup)).toMatch(/^2 spectators AmberFox Basalt$/)
        expect(markup.match(/data-spectator="true"/g)).toHaveLength(2)
        expect(markup).not.toContain('data-spectator-bot')
    })

    it('shows the UTBT Spectator Bot as an item that opens its stream', () => {
        opened.length = 0
        const markup = render([person('900000000000000001', 'AmberFox'), person(SPECTATOR_BOT_ID, 'UTBT Spectator')])
        expect(markup).toMatch(/role="menuitem"[^>]*data-spectator-bot/)
        expect(text(markup)).toBe(`2 spectators AmberFox ${SPECTATOR_BOT_NAME}`)
        expect(opened).toEqual([SPECTATOR_BOT_STREAM])
    })

    it('marks a friend with the Friend icon after their name, and nobody else', () => {
        const markup = render([person('900000000000000001', 'AmberFox'), person('900000000000000002', 'Basalt')], new Set(['900000000000000001']))
        expect(text(markup)).toBe('2 spectators AmberFox Basalt')
        expect(markup.match(/data-friend-icon/g)).toHaveLength(1)
        expect(markup).toMatch(/>AmberFox<\/span><span data-tooltip="Friend"><span role="img" aria-label="Friend"[^]*>Basalt</)
    })

    it('marks nobody signed out or with no friend watching', () => {
        const spectators = [person('900000000000000001', 'AmberFox'), person('900000000000000002', 'Basalt')]
        expect(render(spectators)).not.toContain('data-friend-icon')
        expect(render(spectators, new Set(['900000000000000009']))).not.toContain('data-friend-icon')
    })
})
