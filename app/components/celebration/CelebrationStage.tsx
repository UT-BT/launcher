import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { MotionConfig, motion } from 'framer-motion'
import { ArrowRight, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useModalBehaviour } from '@/app/components/ui/useModalBehaviour'
import type { NavParams } from '@/app/components/navigation/NavigationContext'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useBroadcastFonts } from '@/app/components/broadcast/broadcastFonts'
import { usePrefersReducedMotion } from '@/app/hooks/usePrefersReducedMotion'
import { useTheme } from '@/app/theme/ThemeProvider'
import { isLightTheme } from '@/app/theme/themes'
import { BEATS, backdrop, panel, rise } from './celebrationMotion'
import { ConfettiField } from './celebrationParts'
import './championsCelebration.css'

export interface CelebrationLink {
  view: string
  params: NavParams
  label: string
  phoneLabel?: string
  onOpen: () => void
}

const TALL_TOUCH_TARGET =
  "relative touch:after:absolute touch:after:inset-x-0 touch:after:-inset-y-1.5 touch:after:content-['']"
const ROUND_TOUCH_TARGET = "touch:after:absolute touch:after:-inset-1.5 touch:after:content-['']"

interface CelebrationStageProps {
  titleId: string
  link: CelebrationLink
  onClose: () => void
  children: ReactNode
}

export function CelebrationStage({ titleId, link, onClose, children }: CelebrationStageProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  useModalBehaviour(panelRef, true, onClose)
  useBroadcastFonts()
  const reduced = usePrefersReducedMotion()
  const { themeId } = useTheme()
  const light = isLightTheme(themeId)

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true })
  }, [])

  const closeAfterLink = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest('a, [role="button"]')) window.setTimeout(onClose)
  }

  const openLink = () => {
    link.onOpen()
    onClose()
  }

  return createPortal(
    <MotionConfig skipAnimations={reduced}>
      <motion.div
        data-modal-backdrop
        initial="hidden"
        animate="shown"
        variants={backdrop}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm touch:backdrop-filter-none"
      >
        <motion.div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          variants={panel}
          className={cn(
            'champions-stage relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-xl border border-hairline/10 bg-card shadow-2xl outline-none',
            light && 'champions-stage-light'
          )}
        >
          <span aria-hidden className="champions-wash pointer-events-none absolute inset-0" />
          <span aria-hidden className="champions-grid pointer-events-none absolute inset-0" />
          <span aria-hidden className="champions-edge pointer-events-none absolute inset-x-0 top-0 h-px" />

          <div
            className="champions-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 pb-6 pt-6 sm:px-8 sm:pt-7"
            onClickCapture={closeAfterLink}
          >
            {children}
          </div>

          <motion.div
            variants={rise(BEATS.actions, 8)}
            className="relative grid shrink-0 grid-cols-2 gap-2 border-t border-hairline/5 px-5 py-4 sm:flex sm:justify-center sm:px-8"
          >
            <button
              type="button"
              onClick={onClose}
              className={cn(
                'inline-flex h-9 w-full items-center justify-center rounded-lg border border-hairline/10 bg-hairline/5 px-4 text-sm font-semibold text-foreground transition-colors hover:border-hairline/20 hover:bg-hairline/10 sm:w-44',
                TALL_TOUCH_TARGET
              )}
            >
              Close
            </button>
            <NavLink
              view={link.view}
              params={link.params}
              onActivate={openLink}
              ariaLabel={link.label}
              className={cn(
                'inline-flex h-9 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-promo-gold px-4 text-sm font-semibold text-amber-950 shadow-lg transition duration-200 hover:brightness-110 sm:w-44',
                TALL_TOUCH_TARGET
              )}
            >
              <span className="sm:hidden">{link.phoneLabel ?? link.label}</span>
              <span className="hidden sm:inline">{link.label}</span>
              <ArrowRight className="size-4" aria-hidden />
            </NavLink>
          </motion.div>

          <ConfettiField />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={cn(
              'absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-hairline/10 hover:text-foreground',
              ROUND_TOUCH_TARGET
            )}
          >
            <X className="size-4" />
          </button>
        </motion.div>
      </motion.div>
    </MotionConfig>,
    document.body
  )
}
