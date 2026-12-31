import { motion } from 'framer-motion'
import { formatRush, RUSH_KIND_LABELS } from '@/app/utils/rush'
import { BEATS, rise } from './celebrationMotion'
import { CelebratedPlayer, CelebrationHeadline, Kicker, TrophyMark } from './celebrationParts'
import { CelebrationStage } from './CelebrationStage'
import type { MonthlyTitlesWon, RushYearResult } from './rushYear'

interface RushYearCelebrationProps {
  result: RushYearResult
  onClose: () => void
  onOpenPastWinners: () => void
}

function Results({ score, mapsCounted }: { score: number; mapsCounted: number | null }) {
  const results = [
    { label: 'Yearly rating', value: score },
    { label: 'Maps counted', value: mapsCounted },
  ]
  return (
    <motion.dl
      variants={rise(BEATS.score)}
      className="mt-6 grid w-full max-w-sm grid-cols-2 divide-x divide-hairline/10 rounded-lg border border-hairline/10 bg-hairline/5 py-3"
    >
      {results.map(({ label, value }) => (
        <div key={label} className="flex min-w-0 flex-col items-center gap-1 px-3">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
          <dd className="font-pickban text-3xl font-black italic leading-none tabular-nums text-yellow-300">
            {formatRush(value)}
          </dd>
        </div>
      ))}
    </motion.dl>
  )
}

function MonthlyTitles({ titles }: { titles: MonthlyTitlesWon[] }) {
  return (
    <motion.dl variants={rise(BEATS.podium)} className="mt-6 flex w-full max-w-sm flex-col gap-4">
      {titles.map(({ kind, title, months }) => (
        <div key={kind} className="flex flex-col items-center gap-1">
          <dt className="text-xs text-muted-foreground">{title}</dt>
          <dd className="text-balance text-sm font-semibold leading-relaxed text-foreground">{months.join(', ')}</dd>
        </div>
      ))}
    </motion.dl>
  )
}

export function RushYearCelebration({ result, onClose, onOpenPastWinners }: RushYearCelebrationProps) {
  const { year, winner, monthlyTitles } = result
  return (
    <CelebrationStage
      titleId="rush-year-title"
      link={{ view: 'rush-rating', params: { rushTab: 'winners' }, label: 'Past Winners', onOpen: onOpenPastWinners }}
      onClose={onClose}
    >
      <div className="flex flex-col items-center text-center">
        <TrophyMark />
        <div className="mt-5 w-full">
          <Kicker text={RUSH_KIND_LABELS.year} />
        </div>
        <CelebrationHeadline id="rush-year-title" congratulation="Congratulations to the winner" name={year} />
        <motion.div variants={rise(BEATS.champions, 18)} className="mt-5 max-w-full">
          <CelebratedPlayer userId={winner.user_id} alias={winner.alias} title={winner.active_title} />
        </motion.div>
        <Results score={winner.value} mapsCounted={winner.maps_counted} />
        {monthlyTitles.length > 0 && <MonthlyTitles titles={monthlyTitles} />}
      </div>
    </CelebrationStage>
  )
}
