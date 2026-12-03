import { formatCount } from '../storyFormat'
import type { JokeTable } from '../jokes'
import type { Chapter } from '../storyTypes'
import { bareMapName, counted, formatGap } from './recordsMapName'

export const RECORDS_JOKES: JokeTable<Chapter<'records'>> = [
    {
        when: records => records.closest_miss !== undefined,
        line: ({ closest_miss: miss }) => `${formatGap(miss?.gap ?? 0, 'seconds')} behind ${miss?.holder.alias} on ${bareMapName(miss?.map ?? '')}. That's gotta hurt.`,
    },
    {
        when: records => records.longest_reign?.ongoing === true && records.longest_reign.days >= 1,
        line: ({ longest_reign: reign }) => `${counted(reign?.days ?? 0, 'day', 'days')} on ${bareMapName(reign?.map ?? '')} and still counting. Get comfortable.`,
    },
    {
        when: records => records.longest_reign !== undefined && records.longest_reign.days > 1,
        line: ({ longest_reign: reign }) => `${formatCount(reign?.days ?? 0)} days at the top of ${bareMapName(reign?.map ?? '')}. Long enough to unpack.`,
    },
    {
        when: records => records.partner !== undefined && records.partner.n > 1,
        line: ({ partner }) => `${formatCount(partner?.n ?? 0)} team WRs with ${partner?.alias}. Some duos are just better.`,
    },
    {
        when: records => records.standing_held > 1,
        line: records => `${formatCount(records.standing_held)} of them are still yours. Guard them well.`,
    },
]
