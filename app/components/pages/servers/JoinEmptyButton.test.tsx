import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { FreeNowLine, JoinEmptyButton, PlayingEmptyState, joinEmptyReason } from './JoinEmptyButton'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => <span data-tooltip={String(content)}>{children}</span>,
}))

const render = (count: number | null, gameReason: string | null = null) =>
    renderToStaticMarkup(<JoinEmptyButton count={count} gameReason={gameReason} onOpen={() => {}} />)

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

describe('the Join empty server button', () => {
    it('reads Join empty server with the free count beside it', () => {
        const markup = render(32)
        expect(text(markup)).toBe('Join empty server 32 free')
        expect(markup).toMatch(/data-join-empty-count="?[^>]*>32 free</)
        expect(markup).not.toContain('disabled=""')
        expect(markup).toContain('data-tooltip="Pick a region and join a free server there."')
    })

    it('leaves the count out until the list is read', () => {
        expect(text(render(null))).toBe('Join empty server')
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
        expect(text(markup)).toBe('Join empty server 0 free')
        expect(joinEmptyReason(0, 'Unsupported game version')).toBe('Unsupported game version')
        expect(joinEmptyReason(3, null)).toBeNull()
    })
})

describe('the count line for the web and phones', () => {
    it('reads the count with no button', () => {
        const markup = renderToStaticMarkup(<FreeNowLine count={32} />)
        expect(text(markup)).toBe('32 servers free right now')
        expect(markup).not.toContain('<button')
    })
})

describe('the empty Playing now state', () => {
    it('says nobody is playing, with the same button under it', () => {
        const markup = renderToStaticMarkup(
            <PlayingEmptyState line="Nobody is playing right now." join={<JoinEmptyButton count={32} gameReason={null} onOpen={() => {}} />} />,
        )
        expect(text(markup)).toBe('Nobody is playing right now. Join empty server 32 free')
        expect(markup.indexOf('Nobody is playing')).toBeLessThan(markup.indexOf('data-join-empty'))
    })

    it('shows only the line where there is no button, on the web and phones', () => {
        const markup = renderToStaticMarkup(<PlayingEmptyState line="Nobody is playing right now." join={null} />)
        expect(text(markup)).toBe('Nobody is playing right now.')
        expect(markup).not.toContain('<button')
    })
})
