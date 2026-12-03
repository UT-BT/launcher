import type { Person, PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCount, formatHours, formatShare } from '../storyFormat'
import {
    DENSE_DURATION_MS,
    SLIDE_PALETTES,
    type Chapter,
    type FactTile,
    type LedePart,
    type StoryContext,
    type StoryLayout,
    type StorySlide,
} from '../storyTypes'
import { CLAN_JOKES } from './clanJokes'

export type ClanRosterRow = Person & {
    caps: string
    hours: string
    wrs: string
    bar: number
    me: boolean
    founder: boolean
}

export type ClanMain = {
    id: string
    name: string
    tag: string
    rank: string
    founder: (Person & { me: boolean }) | null
    top: (Person & { caps: string; me: boolean }) | null
    share: ClanShare | null
    roster: ClanRosterRow[]
    more: number
}

type ClanShare = { caps: string; hours: string; wrs: string }

export type ClanJokeData = {
    name: string
    members: number
    founder: Person | null
    top: Person & { caps: number }
    founderIsMe: boolean
    topIsMe: boolean
}

export const CLAN_ROSTER_ROWS: Readonly<Record<StoryLayout, number>> = { landscape: 7, portrait: 5 }

type Member = Chapter<'clan'>['members'][number]

function byCaps(a: Member, b: Member): number {
    return b.caps - a.caps || b.hours - a.hours || a.alias.localeCompare(b.alias)
}

export function clanRoster(members: Member[], playerId: string, rows: number): Member[] {
    const sorted = [...members].sort(byCaps)
    if (sorted.length <= rows) return sorted
    const shown = sorted.slice(0, rows)
    if (shown.some(member => member.id === playerId)) return shown
    const me = sorted.find(member => member.id === playerId)
    return me ? [...shown.slice(0, rows - 1), me] : shown
}

function shareOf(part: number, whole: number): string {
    return formatShare(whole > 0 ? Math.min(1, part / whole) : 0)
}

function clanLede(clan: Chapter<'clan'>): LedePart[] {
    return [
        { text: clan.name, mark: 'accent' },
        { text: ` finished #${formatCount(clan.rank)} of ${formatCount(clan.of)} ${clan.of === 1 ? 'clan' : 'clans'} in caps.` },
    ]
}

function clanTiles(clan: Chapter<'clan'>, share: ClanShare | null): FactTile[] {
    const candidates: (FactTile | null)[] = [
        { label: 'Clan Caps', value: formatCount(clan.caps), tone: 'caps' },
        share ? { label: 'Your Share', value: `${share.caps} of caps` } : null,
        clan.wrs > 0 ? { label: 'Clan WRs', value: formatCount(clan.wrs), tone: 'records' } : null,
        clan.hours > 0 ? { label: 'Clan Hours', value: formatHours(clan.hours), tone: 'playtime' } : null,
    ]
    return candidates.filter((tile): tile is FactTile => tile !== null)
}

export function clanSlide(recap: PlayerRecap, ctx: StoryContext): StorySlide | null {
    const clan = recap.chapters.clan
    if (!clan) return null
    const playerId = recap.player.id
    const me = clan.members.find(member => member.id === playerId)
    const founder: Person | undefined = clan.founder
    const founderIsMe = founder?.id === playerId
    const share: ClanShare | null = me && clan.members.length > 1
        ? { caps: shareOf(me.caps, clan.caps), hours: shareOf(me.hours, clan.hours), wrs: shareOf(me.wrs, clan.wrs) }
        : null
    const best = Math.max(1, ...clan.members.map(member => member.caps))
    const roster = clanRoster(clan.members, playerId, CLAN_ROSTER_ROWS[ctx.layout])
    const main: ClanMain = {
        id: clan.id,
        name: clan.name,
        tag: clan.tag,
        rank: `#${formatCount(clan.rank)} of ${formatCount(clan.of)}`,
        founder: founder ? { id: founder.id, alias: founder.alias, me: founderIsMe } : null,
        top: clan.top.caps > 0 ? { id: clan.top.id, alias: clan.top.alias, caps: formatCount(clan.top.caps), me: clan.top.id === playerId } : null,
        share,
        roster: roster.map(member => ({
            id: member.id,
            alias: member.alias,
            caps: formatCount(member.caps),
            hours: formatHours(member.hours),
            wrs: formatCount(member.wrs),
            bar: member.caps / best,
            me: member.id === playerId,
            founder: member.id === founder?.id,
        })),
        more: clan.members.length - roster.length,
    }
    const jokeData: ClanJokeData = {
        name: clan.name,
        members: clan.members.length,
        founder: founder ?? null,
        top: clan.top,
        founderIsMe,
        topIsMe: clan.top.id === playerId,
    }
    return {
        key: 'clan',
        palette: SLIDE_PALETTES.clan,
        durationMs: DENSE_DURATION_MS,
        label: 'Your Clan',
        lede: clanLede(clan),
        main,
        tiles: clanTiles(clan, share),
        joke: pickJoke(CLAN_JOKES, jokeData),
    }
}
