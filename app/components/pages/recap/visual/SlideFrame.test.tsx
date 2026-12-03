import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { StorySlide } from '../storyTypes'
import { SlideFrame } from './SlideFrame'

const SLIDE: StorySlide = {
    key: 'summary',
    palette: 'brand',
    durationMs: null,
    label: 'Time on the run',
    lede: [{ text: 'That is ' }, { text: '12 days', mark: 'playtime' }, { text: ' and ' }, { text: '340 caps', mark: 'caps' }, { text: ', with ' }, { text: '3 records', mark: 'records' }, { text: ' on ' }, { text: 'CTF-BT-TestMeadow', mark: 'accent' }, { text: '.' }],
    main: { alias: 'NovaTrail', year: 2026 },
    tiles: [
        { label: 'Longest sitting', value: '6.5 h', tone: 'playtime' },
        { label: 'Caps', value: '340', tone: 'caps' },
        { label: 'Records', value: '3', tone: 'records' },
        { label: 'Best day', value: 'Saturday' },
        { label: 'Fifth', value: 'never shown' },
    ],
    joke: 'September alone: 71 hours. That is a part-time job.',
}

function frame(slide: StorySlide, main = <div data-probe="">main block</div>): string {
    return renderToStaticMarkup(<SlideFrame slide={slide}>{main}</SlideFrame>)
}

function textOf(markup: string): string {
    return markup.replace(/<[^>]+>/g, '')
}

describe('SlideFrame', () => {
    it('renders the five rows in order: label, lede, main block, tiles and joke', () => {
        const markup = frame(SLIDE)
        const order = ['data-slide-label', 'story-lede', 'data-slide-main', 'data-slide-tiles', 'story-joke'].map(marker => markup.indexOf(marker))
        expect(order.every(position => position > 0)).toBe(true)
        expect([...order].sort((a, b) => a - b)).toEqual(order)
        expect(markup).toContain('data-slide-frame="summary"')
        expect(textOf(markup)).toContain('Time on the run')
        expect(markup).toMatch(/data-slide-main[^>]*><div class="story-fit"><div data-probe="">main block<\/div><\/div><\/div>/)
        expect(textOf(markup)).toContain('September alone: 71 hours. That is a part-time job.')
    })

    it('reads the lede as one sentence, word by word, and marks each highlighted part by its kind', () => {
        const markup = frame(SLIDE)
        const lede = /<h2[^>]*story-lede[^>]*>(.*?)<\/h2>/.exec(markup)?.[1] ?? ''
        expect(textOf(lede)).toBe('That is 12 days and 340 caps, with 3 records on CTF-BT-TestMeadow.')
        expect(lede.match(/class="story-word"/g)).toHaveLength(14)
        const marked = Object.fromEntries([...lede.matchAll(/<em class="story-mark" data-mark="(\w+)">(.*?)<\/em>/g)].map(match => [match[1], textOf(match[2])]))
        expect(marked).toEqual({ playtime: '12 days', caps: '340 caps', records: '3 records', accent: 'CTF-BT-TestMeadow' })
    })

    it('shows at most four tiles, each value with its tone, and splits a value into a big head and a small line', () => {
        const markup = frame(SLIDE)
        expect(markup.match(/story-fact-value/g)).toHaveLength(4)
        expect(textOf(markup)).not.toContain('never shown')
        expect(markup).toContain('data-tone="playtime">6.5 h<')
        expect(markup).toContain('data-tone="caps">340<')
        expect(markup).toContain('data-tone="records">3<')
        expect(markup).toMatch(/class="story-fact-value story-num">Saturday</)
        const split = frame({ ...SLIDE, tiles: [{ label: 'Home Server', value: '145.7h · on UTBT Public DE' }] })
        expect(split).toMatch(/story-fact-value story-num">145\.7h</)
        expect(split).toContain('<span class="story-fact-sub">on UTBT Public DE</span>')
    })

    it('leaves out the tiles and the joke when the slide has none', () => {
        const markup = frame({ ...SLIDE, tiles: [], joke: null, lede: [] })
        expect(markup).not.toContain('data-slide-tiles')
        expect(markup).not.toContain('story-joke')
        expect(markup).not.toContain('story-lede')
        expect(markup).toContain('data-slide-label')
        expect(markup).toContain('data-slide-main')
    })

    it('draws the anatomy once when a chapter wraps its main block in a frame of its own', () => {
        const markup = frame(SLIDE, <SlideFrame slide={SLIDE}><div data-probe="">inner</div></SlideFrame>)
        expect(markup.match(/data-slide-frame=/g)).toHaveLength(1)
        expect(markup.match(/data-slide-label/g)).toHaveLength(1)
        expect(markup).toMatch(/data-slide-main[^>]*><div class="story-fit"><div data-probe="">inner<\/div><\/div><\/div>/)
    })

    it('centres the intro and the player type', () => {
        expect(frame({ ...SLIDE, key: 'intro' })).toContain('data-align="center"')
        expect(frame({ ...SLIDE, key: 'archetype' })).toContain('data-align="center"')
        expect(frame(SLIDE)).not.toContain('data-align')
    })
})
