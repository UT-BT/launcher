import type { JokeTable } from '../jokes'
import { formatCount } from '../storyFormat'
import type { ClanJokeData } from './clanView'

function caps(count: number): string {
    return `${formatCount(count)} ${count === 1 ? 'cap' : 'caps'}`
}

export const CLAN_JOKES: JokeTable<ClanJokeData> = [
    {
        when: data => data.members === 1 && data.top.caps > 0,
        line: data => `A clan of one. Every cap ${data.name} made this year was yours.`,
    },
    {
        when: data => data.founderIsMe && !data.topIsMe && data.top.caps > 0,
        line: data => `You founded it, but ${data.top.alias} carried it with ${caps(data.top.caps)}.`,
    },
    {
        when: data => data.founderIsMe && data.topIsMe && data.top.caps > 0,
        line: data => `You founded it, then carried it with ${caps(data.top.caps)}. Leading from the front.`,
    },
    {
        when: data => data.founder !== null && !data.founderIsMe && data.topIsMe && data.top.caps > 0,
        line: data => `${data.founder?.alias} founded it, but you carried it with ${caps(data.top.caps)}.`,
    },
]
