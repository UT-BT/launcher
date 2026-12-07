import type { JokeTable } from '../jokes'
import { formatCount } from '../storyFormat'
import type { Chapter } from '../storyTypes'

type Crew = Chapter<'crew'>

const HOURS_PER_DAY = 24

const BIG_GUEST_LIST = 100

function fullDays(crew: Crew): number {
    return Math.floor((crew.together[0]?.hours ?? 0) / HOURS_PER_DAY)
}

export const CREW_JOKES: JokeTable<Crew> = [
    {
        when: crew => crew.together.length === 1,
        line: crew => `A crew of one: ${crew.together[0].alias}. Small, but loyal.`,
    },
    {
        when: crew => crew.together.length > 0 && crew.partners[0]?.id === crew.together[0].id,
        line: crew => `${crew.together[0].alias} again. Servers or team runs, you two are inseparable.`,
    },
    {
        when: crew => fullDays(crew) >= 1,
        line: crew => {
            const days = fullDays(crew)
            const top = crew.together[0]
            return `${formatCount(Math.floor(top.hours))} hours with ${top.alias}. That's ${days} full ${days === 1 ? 'day' : 'days'} side by side.`
        },
    },
    {
        when: crew => crew.met >= BIG_GUEST_LIST,
        line: crew => `You met ${formatCount(crew.met)} players. Someone has to remember all those names.`,
    },
]
