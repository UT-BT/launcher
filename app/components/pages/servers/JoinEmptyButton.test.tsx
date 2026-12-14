import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { FreeNowLine, JOIN_EMPTY_BUTTON_CLASS, JoinEmptyBar, JoinEmptyButton, joinEmptyReason } from './JoinEmptyButton'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => <span data-tooltip={String(content)}>{children}</span>,
}))

const render = (count: number | null, gameReason: string | null = null) =>
    renderToStaticMarkup(<JoinEmptyButton count={count} gameReason={gameReason} onOpen={() => {}} />)

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

describe('the Join empty server button', () => {
    it('reads Join empty server, with no count of its own', () => {
        const markup = render(32)
        expect(text(markup)).toBe('Join empty server')
        expect(markup).not.toContain('disabled=""')
        expect(markup).toContain('data-tooltip="Pick a region and join a free server there."')
    })

    it('takes the accent tint the other join actions use, with no white or green', () => {
        const button = render(32).match(/<button[^>]*class="([^"]*)"/)![1].split(' ')
        expect(button).toEqual(expect.arrayContaining(JOIN_EMPTY_BUTTON_CLASS.split(' ')))
        expect(button).toEqual(expect.arrayContaining(['bg-accent-500/15', 'border-accent-500/40', 'text-accent-200']))
        expect(button).not.toContain('bg-primary')
        expect(render(32)).not.toMatch(/emerald/)
    })

    it('is enabled before the list is read', () => {
        expect(render(null)).not.toContain('disabled=""')
    })

    it('is disabled with the install reason when the game cannot start', () => {
        for (const reason of ['No valid UT99 installation found', 'Unsupported game version', 'Checking your UT99 installation']) {
            const markup = render(32, reason)
            expect(markup).toContain('disabled=""')
            expect(markup).toContain(`data-tooltip="${reason}"`)
        }
    })

    it('is disabled when no server is free', () => {
        const markup = render(0)
        expect(markup).toContain('disabled=""')
        expect(markup).toContain('data-tooltip="No server is free right now."')
        expect(joinEmptyReason(0, 'Unsupported game version')).toBe('Unsupported game version')
        expect(joinEmptyReason(3, null)).toBeNull()
    })
})

describe('the count line', () => {
    it('reads the count in muted text with no button', () => {
        const markup = renderToStaticMarkup(<FreeNowLine count={32} />)
        expect(text(markup)).toBe('32 servers free right now')
        expect(markup).toContain('text-muted-foreground')
        expect(markup).not.toContain('<button')
    })
})

describe('the row above Playing now', () => {
    const button = <JoinEmptyButton count={32} gameReason={null} onOpen={() => {}} />

    it('puts the button first, then the count line', () => {
        const markup = renderToStaticMarkup(<JoinEmptyBar count={32} join={button} />)
        expect(text(markup)).toBe('Join empty server 32 servers free right now')
        expect(markup.indexOf('data-join-empty=')).toBeLessThan(markup.indexOf('data-free-now'))
    })

    it('shows the count line alone on the web and phones', () => {
        const markup = renderToStaticMarkup(<JoinEmptyBar count={0} join={null} />)
        expect(text(markup)).toBe('No servers free right now')
        expect(markup).not.toContain('<button')
    })

    it('shows the button alone until the list is read, and nothing on the web', () => {
        expect(text(renderToStaticMarkup(<JoinEmptyBar count={null} join={button} />))).toBe('Join empty server')
        expect(renderToStaticMarkup(<JoinEmptyBar count={null} join={null} />)).toBe('')
    })
})
