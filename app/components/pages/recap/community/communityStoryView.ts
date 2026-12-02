import type { CommunityRecap } from '@/app/utils/api'
import { SLIDE_PALETTES, type StoryContext, type StorySlide } from '../storyTypes'

export type CommunityNumbersMain = never
export type CommunityMapMain = never
export type CommunityNewMapsMain = never
export type CommunityDayMain = never
export type CommunityCupMain = never
export type CommunityFameMain = never
export type CommunitySummaryMain = { year: number }

export type CommunityMain = CommunityNumbersMain | CommunityMapMain | CommunityNewMapsMain | CommunityDayMain
    | CommunityCupMain | CommunityFameMain | CommunitySummaryMain

export function communityStory(recap: CommunityRecap, _ctx: StoryContext): StorySlide[] {
    const main: CommunitySummaryMain = { year: recap.year }
    return [{
        key: 'community-summary',
        palette: SLIDE_PALETTES['community-summary'],
        durationMs: null,
        label: `UTBT Recap ${recap.year}`,
        lede: [{ text: "The community's year" }],
        main,
        tiles: [],
        joke: null,
    }]
}
