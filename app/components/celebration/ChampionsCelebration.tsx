import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import type { Celebration, CelebrationPlace } from '@/app/utils/api'
import { BEATS, rise } from './celebrationMotion'
import { CelebratedPlayer, CelebrationHeadline, Kicker, TrophyMark } from './celebrationParts'
import { CelebrationStage } from './CelebrationStage'

const MEDALS = {
    2: { label: 'Runner-up', medal: 'champions-medal-silver' },
    3: { label: 'Third place', medal: 'champions-medal-bronze' },
} as const

interface ChampionsCelebrationProps {
    celebration: Celebration
    onClose: () => void
    onOpenStats: () => void
}

function FinalScore({ champion, runnerUp, score }: { champion: string; runnerUp: string; score: Celebration['final_score'] }) {
    return (
        <motion.div variants={rise(BEATS.score)} className="flex w-full flex-col items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Grand Final</span>
            <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg border border-hairline/10 bg-hairline/5 px-4 py-2 font-pickban uppercase">
                <span className="truncate text-right text-lg font-bold text-yellow-300">{champion}</span>
                <span data-final-score className="text-2xl font-black italic tabular-nums">
                    <span className="text-yellow-300">{score.winner}</span>
                    <span className="px-1.5 text-muted-foreground">–</span>
                    <span className="text-muted-foreground">{score.loser}</span>
                </span>
                <span className="truncate text-left text-lg font-bold text-muted-foreground">{runnerUp}</span>
            </div>
        </motion.div>
    )
}

function ClosingNote({ text }: { text: string }) {
    return (
        <motion.div variants={rise(BEATS.message, 10)} className="mt-5 flex flex-col items-center gap-2 text-center">
            <span aria-hidden className="flex items-center gap-2">
                <span className="champions-rule h-px w-8" />
                <span className="champions-spark size-1.5 rotate-45" />
                <span className="champions-rule champions-rule-right h-px w-8" />
            </span>
            <p data-celebration-note className="max-w-md text-balance text-sm leading-relaxed text-muted-foreground">{text}</p>
        </motion.div>
    )
}

function PodiumCard({ place, order, wide }: { place: CelebrationPlace; order: number; wide: boolean }) {
    const medal = MEDALS[place.place === 2 ? 2 : 3]
    return (
        <motion.div
            variants={rise(BEATS.podium + order * 0.09, 18)}
            className={cn('champions-card relative flex min-w-0 flex-col items-center rounded-xl border border-hairline/10 bg-card/30 px-3 pb-3 pt-7 text-center sm:pb-4', wide && 'col-span-2')}
        >
            <span className={cn('champions-medal absolute left-1/2 top-0 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-pickban text-xl font-black italic', medal.medal)}>
                {place.place}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{medal.label}</span>
            <span className="mt-0.5 w-full truncate font-pickban text-xl font-bold uppercase leading-tight text-foreground">{place.team.name}</span>
            <span aria-hidden className="champions-card-rule mt-2.5 h-px w-10" />
            <span className="mt-3 flex max-w-full flex-col items-start gap-1.5">
                {place.team.members.map(member => (
                    <PlayerInfo key={member.user} userId={member.user} alias={member.alias} size="sm" className="max-w-full" />
                ))}
            </span>
        </motion.div>
    )
}

export function ChampionsCelebration({ celebration, onClose, onOpenStats }: ChampionsCelebrationProps) {
    const champion = celebration.podium.find(place => place.place === 1)
    const runnerUp = celebration.podium.find(place => place.place === 2)
    const others = celebration.podium.filter(place => place.place !== 1)
    if (!champion) return null

    return (
        <CelebrationStage
            titleId="champions-title"
            link={{
                view: 'event-detail',
                params: { eventSlug: celebration.slug, eventTab: 'teams' },
                label: 'See the cup stats',
                phoneLabel: 'Cup stats',
                onOpen: onOpenStats,
            }}
            onClose={onClose}
        >
            <div className="flex flex-col items-center text-center">
                <TrophyMark />

                <div className="mt-5 w-full">
                    <Kicker text={celebration.name} />
                </div>
                <CelebrationHeadline id="champions-title" congratulation="Congratulations to the champions" name={champion.team.name} />

                <div className="relative mt-5 grid w-full max-w-sm grid-cols-2 gap-4">
                    {champion.team.members.map((member, index) => (
                        <motion.div key={member.user} variants={rise(BEATS.champions + index * 0.08, 18)} className="min-w-0">
                            <CelebratedPlayer userId={member.user} alias={member.alias} />
                        </motion.div>
                    ))}
                    {champion.team.members.length === 2 && (
                        <motion.span
                            variants={rise(BEATS.champions + 0.12, 0)}
                            aria-hidden
                            className="absolute left-1/2 top-10 -translate-x-1/2 -translate-y-1/2 font-pickban text-2xl font-black italic text-muted-foreground"
                        >
                            &amp;
                        </motion.span>
                    )}
                </div>

                {runnerUp && (
                    <div className="mt-5 w-full">
                        <FinalScore champion={champion.team.name} runnerUp={runnerUp.team.name} score={celebration.final_score} />
                    </div>
                )}
            </div>

            {others.length > 0 && (
                <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:mt-9 sm:gap-x-4">
                    {others.map((place, index) => (
                        <PodiumCard key={place.team.id} place={place} order={index} wide={others.length === 3 && index === 0} />
                    ))}
                </div>
            )}

            {celebration.message && <ClosingNote text={celebration.message} />}
        </CelebrationStage>
    )
}
