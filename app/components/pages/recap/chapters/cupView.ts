import type { Person, PlayerRecap, WDL } from '@/app/utils/api'
import { displayMapName } from '@/app/utils/format'
import { pickJoke } from '../jokes'
import { formatCount, formatStanding } from '../storyFormat'
import {
    DEFAULT_DURATION_MS,
    DENSE_DURATION_MS,
    SLIDE_PALETTES,
    type FactTile,
    type LedePart,
    type StoryContext,
    type StorySlide,
} from '../storyTypes'
import { type Cup, matchesCovered, plural } from './cupFormat'
import { CUP_JOKES } from './cupJokes'

export type CupMedal = 'gold' | 'silver' | 'bronze'

export type CupStep = { round: string; title: string | null; score: string | null; lost: boolean }

export type CupPredictions = {
    bets: string
    bestCall: { label: string; payout: string } | null
    standing: string | null
    line: string
}

export type CupPlayerMain = {
    variant: 'player'
    medal: CupMedal | null
    title: string
    team: { name: string; members: Person[] } | null
    steps: CupStep[]
    record: string[]
    predictions: CupPredictions | null
}

export type CupCrewMain = {
    variant: 'crew'
    covered: number
    unit: string
    roles: string[]
    predictions: CupPredictions | null
}

export type CupPredictorMain = {
    variant: 'predictor'
    bets: number
    unit: string
    predictions: CupPredictions
}

export type CupMain = CupPlayerMain | CupCrewMain | CupPredictorMain

const MEDAL_WORD: Record<CupMedal, string> = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' }

const MEDAL_TITLE: Record<CupMedal, string> = {
    gold: 'Champions',
    silver: 'Silver Medalists',
    bronze: 'Bronze Medalists',
}

const CREW_VERB: Record<NonNullable<Cup['crew_roles']>[number]['role'], string> = {
    caster: 'Cast',
    streamer: 'Streamed',
    referee: 'Adminned',
}

const ORDINAL_FINISH = /^\d+(st|nd|rd|th)$/

const THIRD_PLACE_ROUND = /third/i

function theEvent(name: string): string {
    return /^the /i.test(name) ? name : `the ${name}`
}

function score(pair: readonly [number, number]): string {
    return `${formatCount(pair[0])}–${formatCount(pair[1])}`
}

function wdl(record: WDL): string {
    const parts = record.d > 0 ? [record.w, record.d, record.l] : [record.w, record.l]
    return parts.map(formatCount).join('–')
}

function groupTitle(finish: string | undefined): string | null {
    if (!finish) return null
    if (ORDINAL_FINISH.test(finish)) return `${finish} Place`
    return `Went ${finish.replace('-', '–')}`
}

function cupSteps(cup: Cup): CupStep[] {
    let groupScored = false
    return (cup.path ?? []).map(step => {
        if (step.score) {
            return {
                round: step.label,
                title: step.opponent ?? step.label,
                score: score(step.score),
                lost: step.score[0] < step.score[1],
            }
        }
        const groupMaps = !groupScored && cup.group_maps ? cup.group_maps : null
        groupScored = groupScored || groupMaps !== null
        return {
            round: step.label,
            title: step.opponent ?? groupTitle(step.finish),
            score: groupMaps ? `${formatCount(groupMaps[0])}/${formatCount(groupMaps[1])} maps` : null,
            lost: false,
        }
    })
}

function predictionFacts(cup: Cup): CupPredictions | null {
    const predictions = cup.predictions
    if (!predictions) return null
    const bets = plural(predictions.bets, 'bet', 'bets')
    const bestCall = predictions.best_call
        ? { label: predictions.best_call.label, payout: `${formatCount(predictions.best_call.payout)} coins` }
        : null
    const standing = formatStanding(predictions.standing)
    const line = [
        bets,
        standing && `${standing} on the Leaderboard`,
        bestCall && `Best Prediction: ${bestCall.label}, paid ${bestCall.payout}`,
    ].filter(Boolean).join(' · ')
    return { bets, bestCall, standing, line }
}

function standingTiles(predictions: CupPredictions | null): FactTile[] {
    return predictions?.standing ? [{ label: 'Predictor Rank', value: predictions.standing }] : []
}

function playerLede(cup: Cup): LedePart[] {
    if (cup.medal) {
        const rest = cup.medal === 'silver' && cup.one_map_from_gold ? ' One game from gold.' : null
        const tail = rest ?? {
            gold: ` Champions of ${theEvent(cup.event.name)}.`,
            silver: ` Runners-up at ${theEvent(cup.event.name)}.`,
            bronze: ` On the podium at ${theEvent(cup.event.name)}.`,
        }[cup.medal]
        return [{ text: `${MEDAL_WORD[cup.medal]}.`, mark: 'accent' }, { text: tail }]
    }
    const furthest = [...(cup.path ?? [])].reverse().find(step => step.score && !THIRD_PLACE_ROUND.test(step.label))
    const team = cup.team?.name ?? 'Your team'
    return furthest
        ? [{ text: team, mark: 'accent' }, { text: ` reached the ${furthest.label}.` }]
        : [{ text: team, mark: 'accent' }, { text: ` played ${theEvent(cup.event.name)}.` }]
}

function playerSlide(cup: Cup): Omit<StorySlide, 'key' | 'palette' | 'label' | 'joke'> {
    const predictions = predictionFacts(cup)
    const record = cup.record
    const main: CupPlayerMain = {
        variant: 'player',
        medal: cup.medal ?? null,
        title: cup.medal ? MEDAL_TITLE[cup.medal] : 'Cup run',
        team: cup.team ? { name: cup.team.name, members: cup.team.members } : null,
        steps: cupSteps(cup),
        record: record ? [`Maps ${wdl(record.maps)}`, `Caps ${score([record.caps.for, record.caps.against])}`] : [],
        predictions,
    }
    const tiles: FactTile[] = [
        ...(record ? [{ label: 'Matches', value: wdl(record.matches) }] : []),
        ...(cup.signature ? [{ label: 'Signature Pick', value: displayMapName(cup.signature.map) }] : []),
        ...(cup.most_banned ? [{ label: 'Vetoed the Most', value: displayMapName(cup.most_banned.map) }] : []),
        ...(cup.records_held ? [{ label: 'Cup Records', value: formatCount(cup.records_held), tone: 'records' as const }] : []),
    ]
    return { durationMs: DENSE_DURATION_MS, lede: playerLede(cup), main, tiles }
}

function crewSlide(cup: Cup): Omit<StorySlide, 'key' | 'palette' | 'label' | 'joke'> | null {
    const predictions = predictionFacts(cup)
    const roles = (cup.crew_roles ?? []).filter(role => role.matches > 0)
    if (roles.length > 0) {
        const covered = matchesCovered(cup)
        const main: CupCrewMain = {
            variant: 'crew',
            covered,
            unit: covered === 1 ? 'match' : 'matches',
            roles: roles.map(role => `${CREW_VERB[role.role]} ${plural(role.matches, 'match', 'matches')}`),
            predictions,
        }
        return {
            durationMs: DEFAULT_DURATION_MS,
            lede: [{ text: 'Crew.', mark: 'accent' }, { text: ` You covered ${plural(covered, 'match', 'matches')} of ${theEvent(cup.event.name)}.` }],
            main,
            tiles: [
                ...(cup.predictions ? [{ label: 'Bets Placed', value: formatCount(cup.predictions.bets) }] : []),
                ...standingTiles(predictions),
            ],
        }
    }
    if (!predictions || !cup.predictions) return null
    const bets = cup.predictions.bets
    const main: CupPredictorMain = { variant: 'predictor', bets, unit: bets === 1 ? 'bet' : 'bets', predictions }
    return {
        durationMs: DEFAULT_DURATION_MS,
        lede: [{ text: 'Predictor.', mark: 'accent' }, { text: ` You predicted ${theEvent(cup.event.name)} from Twitch chat.` }],
        main,
        tiles: standingTiles(predictions),
    }
}

export function cupSlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    const cup = recap.chapters.cup
    if (!cup) return null
    const body = cup.role === 'player' ? playerSlide(cup) : crewSlide(cup)
    if (!body) return null
    return {
        key: 'cup',
        palette: SLIDE_PALETTES.cup,
        label: cup.event.name,
        ...body,
        joke: pickJoke(CUP_JOKES, cup),
    }
}
