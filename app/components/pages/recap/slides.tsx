import type { ComponentType } from 'react'
import { ArchetypeSlide } from './chapters/ArchetypeSlide'
import type { ArchetypeMain } from './chapters/archetypeView'
import { ClanSlide } from './chapters/ClanSlide'
import type { ClanMain } from './chapters/clanView'
import { ClockSlide } from './chapters/ClockSlide'
import type { ClockMain } from './chapters/clockView'
import { CrewSlide } from './chapters/CrewSlide'
import type { CrewMain } from './chapters/crewView'
import { CupSlide } from './chapters/CupSlide'
import type { CupMain } from './chapters/cupView'
import { IntroSlide } from './chapters/IntroSlide'
import type { IntroMain } from './chapters/introView'
import { MapperSlide } from './chapters/MapperSlide'
import type { MapperMain } from './chapters/mapperView'
import { MapsSlide } from './chapters/MapsSlide'
import type { MapsMain } from './chapters/mapsView'
import { NemesisSlide } from './chapters/NemesisSlide'
import type { NemesisMain } from './chapters/nemesisView'
import { NoteSlide } from './chapters/NoteSlide'
import type { NoteMain } from './chapters/noteView'
import { OpeningSlide } from './chapters/OpeningSlide'
import type { OpeningMain } from './chapters/openingView'
import { RecordsSlide } from './chapters/RecordsSlide'
import type { RecordsMain } from './chapters/recordsView'
import { RivalSlide } from './chapters/RivalSlide'
import type { RivalMain } from './chapters/rivalView'
import { RunsSlide } from './chapters/RunsSlide'
import type { RunsMain } from './chapters/runsView'
import { SummarySlide } from './chapters/SummarySlide'
import type { SummaryMain } from './chapters/summaryView'
import { TimeSlide } from './chapters/TimeSlide'
import type { TimeMain } from './chapters/timeView'
import { CommunityCupSlide } from './community/CommunityCupSlide'
import { CommunityDaySlide } from './community/CommunityDaySlide'
import { CommunityFameSlide } from './community/CommunityFameSlide'
import { CommunityMapSlide } from './community/CommunityMapSlide'
import { CommunityNewMapsSlide } from './community/CommunityNewMapsSlide'
import { CommunityNumbersSlide } from './community/CommunityNumbersSlide'
import { CommunitySummarySlide } from './community/CommunitySummarySlide'
import type {
    CommunityCupMain,
    CommunityDayMain,
    CommunityFameMain,
    CommunityMapMain,
    CommunityNewMapsMain,
    CommunityNumbersMain,
    CommunitySummaryMain,
} from './community/communityStoryView'
import type { ChapterMain, SlideProps, StoryKey } from './storyTypes'

type SlideMains = {
    'intro': IntroMain
    'opening': OpeningMain
    'time': TimeMain
    'clock': ClockMain
    'maps': MapsMain
    'runs': RunsMain
    'records': RecordsMain
    'nemesis': NemesisMain
    'crew': CrewMain
    'rival': RivalMain
    'cup': CupMain
    'clan': ClanMain
    'mapper': MapperMain
    'archetype': ArchetypeMain
    'note': NoteMain
    'summary': SummaryMain
    'community-numbers': CommunityNumbersMain
    'community-map': CommunityMapMain
    'community-new-maps': CommunityNewMapsMain
    'community-day': CommunityDayMain
    'community-cup': CommunityCupMain
    'community-fame': CommunityFameMain
    'community-summary': CommunitySummaryMain
}

export const SLIDE_COMPONENTS: { [K in StoryKey]: ComponentType<SlideProps<SlideMains[K]>> } = {
    'intro': IntroSlide,
    'opening': OpeningSlide,
    'time': TimeSlide,
    'clock': ClockSlide,
    'maps': MapsSlide,
    'runs': RunsSlide,
    'records': RecordsSlide,
    'nemesis': NemesisSlide,
    'crew': CrewSlide,
    'rival': RivalSlide,
    'cup': CupSlide,
    'clan': ClanSlide,
    'mapper': MapperSlide,
    'archetype': ArchetypeSlide,
    'note': NoteSlide,
    'summary': SummarySlide,
    'community-numbers': CommunityNumbersSlide,
    'community-map': CommunityMapSlide,
    'community-new-maps': CommunityNewMapsSlide,
    'community-day': CommunityDaySlide,
    'community-cup': CommunityCupSlide,
    'community-fame': CommunityFameSlide,
    'community-summary': CommunitySummarySlide,
}

export function SlideView(props: SlideProps<ChapterMain>) {
    const Component = SLIDE_COMPONENTS[props.slide.key] as ComponentType<SlideProps<ChapterMain>>
    return <Component {...props} />
}
