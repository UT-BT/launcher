import type { RecapUnit } from '@/app/utils/api'
import type { JokeTable } from '../jokes'
import { formatCount } from '../storyFormat'
import type { Chapter } from '../storyTypes'
import { plural } from './mapsName'

export type RunsJokeData = { runs: Chapter<'runs'>; hours: number | null; unit: RecapUnit }

const HUGE_DODGES = 1000
const MOST_HOURS_SHARE = 0.5

export const RUNS_JOKES: JokeTable<RunsJokeData> = [
    {
        when: ({ runs, hours, unit }) => unit === 'hours' && hours !== null && Math.round(runs.run_hours) >= 1
            && runs.run_hours <= hours * MOST_HOURS_SHARE,
        line: ({ runs, hours }) => `Only ${formatCount(runs.run_hours)} of your ${formatCount(hours!)} hours ended in a cap. The rest was character building.`,
    },
    {
        when: ({ runs }) => (runs.dodges ?? 0) >= HUGE_DODGES,
        line: ({ runs }) => `${formatCount(runs.dodges!)} dodges. The floor was never safe.`,
    },
    {
        when: ({ runs }) => !runs.glow_up && runs.old_pbs_beaten === 0 && runs.pbs_set > 1,
        line: ({ runs }) => `No old PB fell this year. You were busy setting ${formatCount(runs.pbs_set)} new ones.`,
    },
    {
        when: ({ runs }) => !runs.streak && runs.caps > 1,
        line: ({ runs }) => `${formatCount(runs.caps)} caps and never two days in a row. Pacing yourself.`,
    },
    {
        when: ({ unit }) => unit === 'caps',
        line: ({ runs }) => `${plural(formatCount(runs.caps), runs.caps, 'cap')}, and nobody was timing the hours.`,
    },
]
