import type { JokeTable } from '../jokes'
import { plural, type MapperJokeData } from './mapperView'

const STINGY_CAPS = 3
const CROWD = 5
const BUSY_HOURS = 100
const DECIMAL = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

export const MAPPER_JOKES: JokeTable<MapperJokeData> = [
    {
        when: data => data.leastCapped !== null && data.leastCapped.caps === 0 && data.leastCapped.players >= CROWD,
        line: data => `${plural(data.leastCapped?.players ?? 0, 'player')} tried ${data.leastCapped?.name}. Not one of them capped it all year. Working as intended.`,
    },
    {
        when: data => data.leastCapped !== null && data.leastCapped.caps > 0 && data.leastCapped.caps <= STINGY_CAPS
            && data.leastCapped.players >= CROWD,
        line: data => `${plural(data.leastCapped?.players ?? 0, 'player')} tried ${data.leastCapped?.name}. Only ${plural(data.leastCapped?.caps ?? 0, 'cap')} throughout the year. Working as intended.`,
    },
    {
        when: data => data.players === 0 && data.released >= data.maps,
        line: data => `Nobody has run ${data.maps === 1 ? 'it' : 'them'} yet. Who will be the first?`,
    },
    {
        when: data => data.maps === 1 && data.players >= 2,
        line: data => `One map, ${plural(data.players, 'player')}. Quality over quantity.`,
    },
    {
        when: data => data.othersHours >= BUSY_HOURS,
        line: data => `${DECIMAL.format(data.othersHours)} hours of other people's evenings. You're welcome.`,
    },
    {
        when: data => data.released === 0 && data.players > 0,
        line: data => `Nothing new in ${data.year}, and they still came back to run your old ones. Maybe ${data.year + 1}?`,
    },
]
