import type { PlayerRecap, Standing } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCapTime, formatCount, formatRecapDate, formatStanding } from '../storyFormat'
import {
    DEFAULT_DURATION_MS,
    MAX_TILES,
    SLIDE_PALETTES,
    type Chapter,
    type FactTile,
    type LedePart,
    type StoryContext,
    type StorySlide,
} from '../storyTypes'
import { bareMapName, plural } from './mapsName'
import { RUNS_JOKES } from './runsJokes'

export type RunsMonth = { label: string; caps: number; peak: boolean }

export type RunsMain = {
    caps: string
    unitLabel: 'Cap' | 'Caps'
    standing: string | null
    pbsSet: string | null
    streak: string | null
    split: { solo: number; team: number; soloLabel: string; teamLabel: string }
    months: RunsMonth[]
    peak: { month: string; caps: string }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function standingLine(standing: Standing): string | null {
    const text = formatStanding(standing)
    if (!text || !standing) return null
    return 'rank' in standing ? `${text} Players` : `${text} of Players`
}

function teamLede(caps: number, team: number): string {
    if (team <= 0) return caps === 1 ? ', and it was solo.' : ', every one of them solo.'
    if (team >= caps) return caps === 1 ? ', and it was with a teammate.' : ', every one of them with a teammate.'
    return `, ${formatCount(team)} of them with a teammate.`
}

function lede(runs: Chapter<'runs'>): LedePart[] {
    return [
        { text: plural(formatCount(runs.caps), runs.caps, 'cap'), mark: 'caps' },
        { text: teamLede(runs.caps, runs.team) },
    ]
}

function months(values: number[]): { bars: RunsMonth[]; peak: RunsMain['peak'] } {
    const max = Math.max(0, ...values)
    const peakIndex = Math.max(0, values.indexOf(max))
    return {
        bars: MONTHS.map((month, index) => ({ label: month[0], caps: values[index] ?? 0, peak: index === peakIndex })),
        peak: { month: MONTHS[peakIndex], caps: formatCount(values[peakIndex] ?? 0) },
    }
}

function streakLine(streak: Chapter<'runs'>['streak']): string | null {
    if (!streak) return null
    const from = formatRecapDate(streak.from)
    const to = formatRecapDate(streak.to)
    const range = streak.from.slice(0, 7) === streak.to.slice(0, 7) ? `${from}–${to.split(' ').pop()}` : `${from}–${to}`
    return `${formatCount(streak.days)}-Day Streak (${range})`
}

function tiles(runs: Chapter<'runs'>): FactTile[] {
    const candidates: (FactTile | null)[] = [
        {
            label: 'Best Day',
            value: `${plural(formatCount(runs.best_day.caps), runs.best_day.caps, 'cap')} · ${formatRecapDate(runs.best_day.date)} · ${bareMapName(runs.best_day.map)}`,
            tone: 'caps',
        },
        {
            label: 'Most Capped',
            value: `${plural(formatCount(runs.most_capped.caps), runs.most_capped.caps, 'cap')} · on ${bareMapName(runs.most_capped.map)}`,
            tone: 'caps',
        },
        runs.glow_up ? {
            label: 'Biggest Glow-Up',
            value: `${formatCapTime(runs.glow_up.from)} → ${formatCapTime(runs.glow_up.to)} · ${bareMapName(runs.glow_up.map)}`,
        } : null,
        runs.dodges === undefined ? null : { label: 'Dodges', value: formatCount(runs.dodges) },
        runs.old_pbs_beaten > 0 ? { label: 'Old PBs Beaten', value: formatCount(runs.old_pbs_beaten) } : null,
    ]
    return candidates.filter((tile): tile is FactTile => tile !== null)
}

function yearHours(recap: PlayerRecap): number | null {
    return recap.chapters.time?.hours ?? recap.summary.hours ?? null
}

export function runsSlide(recap: PlayerRecap, ctx: StoryContext): StorySlide | null {
    const runs = recap.chapters.runs
    if (!runs || runs.caps <= 0) return null
    const solo = Math.max(0, runs.caps - runs.team)
    const team = Math.min(runs.caps, Math.max(0, runs.team))
    const monthly = months(runs.months)
    const main: RunsMain = {
        caps: formatCount(runs.caps),
        unitLabel: runs.caps === 1 ? 'Cap' : 'Caps',
        standing: standingLine(runs.standing),
        pbsSet: runs.pbs_set > 0 ? plural(formatCount(runs.pbs_set), runs.pbs_set, 'New PB') : null,
        streak: streakLine(runs.streak),
        split: { solo, team, soloLabel: formatCount(solo), teamLabel: formatCount(team) },
        months: monthly.bars,
        peak: monthly.peak,
    }
    return {
        key: 'runs',
        palette: SLIDE_PALETTES.runs,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Your Runs',
        lede: lede(runs),
        main,
        tiles: tiles(runs).slice(0, MAX_TILES[ctx.layout]),
        joke: pickJoke(RUNS_JOKES, { runs, hours: yearHours(recap), unit: recap.unit }),
    }
}
