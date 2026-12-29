import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ActiveTitle } from '@/app/utils/api'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { PICK_BAN_HUES, tint } from '@/app/components/broadcast/broadcastTone'
import { useTheme } from '@/app/theme/ThemeProvider'
import { isLightTheme } from '@/app/theme/themes'
import { BEATS, RAYS_TURN, aura, confetti, rays, rise, rule, shockwave, slam, sparks, stamp } from './celebrationMotion'
import './championsCelebration.css'

const GOLD = PICK_BAN_HUES.gold

const CONFETTI_TINTS = [
  'bg-pickban-gold',
  'bg-amber-200',
  'bg-white',
  'bg-slate-300',
  'bg-pickban-gold',
  'bg-amber-500',
]

function nameSize(name: string): string {
  if (name.length > 22) return 'clamp(30px, 9vw, 40px)'
  if (name.length > 14) return 'clamp(36px, 11vw, 52px)'
  return 'clamp(40px, 13vw, 66px)'
}

export function TrophyMark() {
  const burst = useMemo(() => sparks(BEATS.trophy + 0.12), [])
  return (
    <div className="relative grid size-18 place-items-center sm:size-20">
      <motion.span
        variants={rays(0.1)}
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 size-[340%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
      >
        <motion.span animate={RAYS_TURN} className="champions-rays-fan block size-full rounded-full" />
      </motion.span>
      <motion.span
        variants={aura(BEATS.trophy)}
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 size-[220%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, ${tint(GOLD, 45)} 0%, ${tint(GOLD, 14)} 34%, transparent 66%)` }}
      />
      {[0, 0.16].map((offset) => (
        <motion.span
          key={offset}
          variants={shockwave(BEATS.trophy + 0.1 + offset)}
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full border-2"
          style={{ borderColor: GOLD, boxShadow: `0 0 24px ${GOLD}, inset 0 0 14px ${tint(GOLD, 55)}` }}
        />
      ))}
      <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-0">
        {burst.map((variants, index) => (
          <motion.span
            key={index}
            variants={variants}
            className="absolute -ml-2.5 -mt-px h-0.5 w-5 rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent, ${GOLD} 45%, white)`,
              boxShadow: `0 0 6px ${GOLD}`,
            }}
          />
        ))}
      </span>
      <motion.div
        variants={slam(BEATS.trophy)}
        className="champions-trophy relative grid size-18 place-items-center rounded-full sm:size-20"
      >
        <Trophy aria-hidden className="size-8 sm:size-9" strokeWidth={2} />
      </motion.div>
    </div>
  )
}

export function ConfettiField() {
  const pieces = useMemo(() => confetti(BEATS.trophy + 0.15), [])
  return (
    <span aria-hidden className="champions-confetti pointer-events-none absolute left-1/2 size-0">
      {pieces.map((variants, index) => (
        <motion.span
          key={index}
          variants={variants}
          className={cn(
            'absolute',
            index % 3 === 0 ? '-ml-1 -mt-1 size-2 rounded-full' : '-ml-[3px] -mt-1.5 h-3 w-1.5 rounded-[1px]',
            CONFETTI_TINTS[index % CONFETTI_TINTS.length]
          )}
        />
      ))}
    </span>
  )
}

export function Kicker({ text }: { text: string }) {
  return (
    <div className="flex w-full items-center justify-center gap-3">
      <motion.span
        variants={rule(BEATS.kicker)}
        aria-hidden
        className="champions-rule h-px min-w-3 max-w-16 flex-1 origin-right"
      />
      <motion.span
        variants={rise(BEATS.kicker, 6)}
        className="whitespace-nowrap font-pickban text-xs font-bold uppercase tracking-[0.25em] text-yellow-300 sm:text-sm"
      >
        {text}
      </motion.span>
      <motion.span
        variants={rule(BEATS.kicker)}
        aria-hidden
        className="champions-rule champions-rule-right h-px min-w-3 max-w-16 flex-1 origin-left"
      />
    </div>
  )
}

interface CelebrationHeadlineProps {
  id: string
  congratulation: string
  name: string
}

export function CelebrationHeadline({ id, congratulation, name }: CelebrationHeadlineProps) {
  const { themeId } = useTheme()
  const light = isLightTheme(themeId)
  return (
    <>
      <motion.p
        id={id}
        variants={rise(BEATS.kicker + 0.08, 6)}
        className="mt-3 text-[10px] uppercase tracking-[0.3em] text-muted-foreground"
      >
        {congratulation}
      </motion.p>
      <motion.p
        data-champion-name
        variants={stamp(BEATS.name)}
        className="mt-1 max-w-full text-balance break-words font-pickban font-black uppercase italic leading-[0.95] text-yellow-300"
        style={{
          fontSize: nameSize(name),
          textShadow: light ? `0 0 28px ${tint(GOLD, 35)}` : `0 0 40px ${tint(GOLD, 50)}, 0 6px 20px rgba(0,0,0,0.5)`,
        }}
      >
        {name}
      </motion.p>
    </>
  )
}

interface CelebratedPlayerProps {
  userId: string
  alias: string | null
  title?: ActiveTitle | null
}

export function CelebratedPlayer({ userId, alias, title }: CelebratedPlayerProps) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2.5">
      <span className="champions-avatar-ring rounded-full p-[3px]">
        <PlayerInfo userId={userId} alias={alias} title={title} size="xl" presentation="avatar" />
      </span>
      <PlayerInfo
        userId={userId}
        alias={alias}
        title={title}
        size="lg"
        layout={title ? 'vertical' : 'horizontal'}
        presentation="name"
        className="mx-auto max-w-full"
      />
    </div>
  )
}
