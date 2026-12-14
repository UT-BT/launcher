import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SplitActionButton, primaryAction, usableAction, type SplitAction } from './SplitActionButton'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => <span data-tooltip={String(content)}>{children}</span>,
}))

const action = (id: string, extra: Partial<SplitAction> = {}): SplitAction => ({
    id, label: id, hint: `${id} hint`, disabledReason: null, icon: null, accent: id === 'play', onSelect: () => undefined, ...extra,
})

const render = (actions: SplitAction[]) => renderToStaticMarkup(<SplitActionButton actions={actions} menuLabel="Join options" />)

const buttons = (markup: string) => [...markup.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(match => ({
    text: match[2].replace(/<[^>]+>/g, '').trim() || (match[1].match(/aria-label="([^"]+)"/)?.[1] ?? ''),
    disabled: match[1].includes('disabled=""'),
}))

describe('the split action button', () => {
    it('renders nothing without actions', () => {
        expect(render([])).toBe('')
        expect(primaryAction([])).toBeNull()
    })

    it('is a plain button with its hint when there is a single action', () => {
        const markup = render([action('watch')])
        expect(buttons(markup)).toEqual([{ text: 'watch', disabled: false }])
        expect(markup).toContain('data-tooltip="watch hint"')
        expect(markup).not.toContain('data-split-menu')
    })

    it('leads with the first action that can run and puts every action behind the arrow', () => {
        const markup = render([action('play', { disabledReason: 'Full' }), action('together'), action('watch')])
        expect(markup).toContain('data-split-action="together"')
        expect(buttons(markup)).toEqual([{ text: 'together', disabled: false }, { text: 'Join options', disabled: false }])
    })

    it('shows the first action disabled with its reason, and a disabled arrow, when none can run', () => {
        const markup = render([action('play', { disabledReason: 'No game' }), action('watch', { disabledReason: 'No game' })])
        expect(markup).toContain('data-tooltip="No game"')
        expect(buttons(markup)).toEqual([{ text: 'play', disabled: true }, { text: 'Join options', disabled: true }])
    })

    it('treats a busy action as not ready without a reason', () => {
        expect(usableAction(action('watch', { busy: true }))).toBe(false)
        expect(primaryAction([action('watch', { busy: true }), action('play')])?.id).toBe('play')
    })

    it('names the lead button by its accessible name when it has one', () => {
        expect(render([action('play', { name: 'Play with Ann' })])).toContain('aria-label="Play with Ann"')
    })
})
