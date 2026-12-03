import type { JokeTable } from '../jokes'
import { formatCount } from '../storyFormat'
import type { Chapter } from '../storyTypes'

export type RivalJokeData = Chapter<'rival'> & { year: number }

function score(high: number, low: number): string {
    return `${formatCount(high)}–${formatCount(low)}`
}

export const RIVAL_JOKES: JokeTable<RivalJokeData> = [
    {
        when: rival => rival.lost > rival.took,
        line: rival => `They lead ${score(rival.lost, rival.took)}. I guess there's always ${rival.year + 1}.`,
    },
    {
        when: rival => rival.took > 0 && rival.lost === 0,
        line: rival => `${score(rival.took, 0)}, and not one taken back. Pure domination.`,
    },
    {
        when: rival => rival.took > rival.lost,
        line: rival => `You lead ${score(rival.took, rival.lost)}. Better step it up in ${rival.year + 1}, they'll be back for sure.`,
    },
    {
        when: rival => rival.took === rival.lost,
        line: rival => `Dead even at ${score(rival.took, rival.lost)}. Next year settles it.`,
    },
]
