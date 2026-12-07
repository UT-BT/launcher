import { viewToPath } from '@/app/components/navigation/routes'
import type { PlayerRecap, RecapCardFormat } from '@/app/utils/api'
import { SITE_ORIGIN } from '@/app/utils/siteOrigin'
import { formatCount } from '../storyFormat'
import { SLIDE_PALETTES, type LedePart, type StoryContext, type StorySlide } from '../storyTypes'

export type SummaryCardFormat = Extract<RecapCardFormat, 'story' | 'square'>

export const SUMMARY_CARD_FORMATS: readonly SummaryCardFormat[] = ['story', 'square']

export type SummaryCta =
    | { kind: 'own'; label: 'See Your Own Recap' }
    | { kind: 'community'; label: 'See the Community Recap' }
    | { kind: 'login'; label: 'Log In to See Yours' }

export type SummaryYear = { year: number; current: boolean }

export type SummarySelf = { views: string | null; hidden: boolean }

export type SummaryMain = {
    year: number
    playerId: string
    alias: string
    cards: Record<SummaryCardFormat, string>
    files: Record<SummaryCardFormat, string>
    link: string
    years: SummaryYear[]
    self: SummarySelf | null
    cta: SummaryCta | null
}

const SLUG_LENGTH = 40

const FALLBACK_SLUG = 'player'

function slug(text: string): string {
    const full = text
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    return full.slice(0, SLUG_LENGTH).replace(/-+$/, '') || FALLBACK_SLUG
}

export function summaryCardFile(year: number, alias: string, format: SummaryCardFormat): string {
    return `utbt-recap-${year}-${slug(alias)}-${format}.png`
}

function summaryYears(recap: PlayerRecap): SummaryYear[] {
    const years = [...new Set([...recap.years, recap.year])].sort((a, b) => b - a)
    if (years.length < 2) return []
    return years.map(year => ({ year, current: year === recap.year }))
}

function viewsLabel(views: number | undefined): string | null {
    if (!views || views <= 0) return null
    return `Viewed ${formatCount(views)} ${views === 1 ? 'time' : 'times'}`
}

function summaryCta(ctx: StoryContext): SummaryCta | null {
    if (ctx.viewer === 'self') return null
    if (ctx.viewer === 'anonymous') return { kind: 'login', label: 'Log In to See Yours' }
    return ctx.hasOwnRecap ? { kind: 'own', label: 'See Your Own Recap' } : { kind: 'community', label: 'See the Community Recap' }
}

function summaryLede(recap: PlayerRecap, ctx: StoryContext): LedePart[] {
    const year: LedePart = { text: String(recap.year), mark: 'accent' }
    if (ctx.viewer === 'self') return [{ text: 'That was your ' }, year, { text: `, ${recap.player.alias}.` }]
    return [{ text: `That was ${recap.player.alias}'s ` }, year, { text: '.' }]
}

export function summarySlide(recap: PlayerRecap, ctx: StoryContext): StorySlide {
    const { id, alias } = recap.player
    const main: SummaryMain = {
        year: recap.year,
        playerId: id,
        alias,
        cards: { story: recap.cards.story, square: recap.cards.square },
        files: {
            story: summaryCardFile(recap.year, alias, 'story'),
            square: summaryCardFile(recap.year, alias, 'square'),
        },
        link: SITE_ORIGIN + viewToPath('recap-player', { year: recap.year, playerId: id }),
        years: summaryYears(recap),
        self: ctx.viewer === 'self' ? { views: viewsLabel(recap.viewer.views), hidden: recap.viewer.hidden ?? false } : null,
        cta: summaryCta(ctx),
    }
    return {
        key: 'summary',
        palette: SLIDE_PALETTES.summary,
        durationMs: null,
        label: `UTBT Recap ${recap.year}`,
        lede: summaryLede(recap, ctx),
        main,
        tiles: [],
        joke: null,
    }
}
