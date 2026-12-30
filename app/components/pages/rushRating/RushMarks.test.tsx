import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RankChange, RankChangeInDays } from './RushMarks'

const text = (markup: string) => markup.replace(/<[^>]+>/g, '')

describe('the change of the rank', () => {
    it('shows nothing for a player without an earlier rank', () => {
        expect(renderToStaticMarkup(<RankChange change={null} />)).toBe('')
        expect(renderToStaticMarkup(<RankChangeInDays change={null} />)).toBe('')
    })

    it('shows how many places a player moved', () => {
        expect(text(renderToStaticMarkup(<RankChange change={3} />))).toBe('Up 3')
        expect(text(renderToStaticMarkup(<RankChange change={-2} />))).toBe('Down 2')
        expect(text(renderToStaticMarkup(<RankChange change={0} />))).toBe('Same place')
        expect(text(renderToStaticMarkup(<RankChangeInDays change={3} />))).toBe('Up 3in 30 days')
    })
})
