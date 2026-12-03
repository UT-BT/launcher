import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useModalBehaviour } from '@/app/components/ui/useModalBehaviour'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { SITE_NAME } from '@/app/components/navigation/titles'
import { useDocumentTitle } from '@/app/components/navigation/useDocumentMeta'
import { useRecapStatus } from '@/app/components/recap/RecapStatusProvider'
import { StoryTrackerContext, useStoryTracker } from '@/app/components/recap/tracker/useStoryTracker'
import { usePrefersReducedMotion } from '@/app/hooks/usePrefersReducedMotion'
import { IS_WEB } from '@/app/platform'
import type { SlideKey, UserProfile, ViewSource } from '@/app/utils/api'
import { usePreloadedSummaryCard } from './chapters/summaryCard'
import { RecapChooser } from './RecapChooser'
import { StoryPlayer } from './player/StoryPlayer'
import { browserTimeZone, loadStory, zoneToSave, type LoadedStory } from './storyLoad'
import { newestLiveYear, resolveStoryTarget, type StoryTarget } from './storyRoute'
import type { StoryContext, StorySlide } from './storyTypes'
import { buildCommunityStory, buildStory } from './storyView'
import { useStoryLayout } from './useStoryLayout'
import { StoryBackdrop } from './visual/StoryBackdrop'

export interface RecapPageProps {
    view: string
    year?: number
    playerId?: string | number
    source?: ViewSource
    community?: boolean
    userProfile?: UserProfile
}

const STORY_TEXT = 'var(--story-ink)'

function localIsoDate(now: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0')
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function targetKey(target: StoryTarget): string {
    if (target.kind === 'player') return `player:${target.year}:${target.playerId}`
    if (target.kind === 'community') return `community:${target.year}`
    if (target.kind === 'choose') return `choose:${target.year}`
    return target.kind
}

export function RecapPage({ view, year, playerId, source, community, userProfile }: RecapPageProps) {
    const { navigate, back, canBack } = useNavigation()
    const { status, settled } = useRecapStatus()
    const userId = userProfile?.id ?? null
    const tokenRef = useRef(userProfile?.accessToken ?? '')
    tokenRef.current = userProfile?.accessToken ?? ''
    const panelRef = useRef<HTMLDivElement>(null)
    useModalBehaviour(panelRef, true)

    const target = resolveStoryTarget({ view, year, playerId: playerId === undefined ? undefined : String(playerId), community }, status, settled, userId)
    const key = targetKey(target)
    const targetRef = useRef(target)
    targetRef.current = target
    const zoneRef = useRef<string | null>(null)
    zoneRef.current = zoneToSave(target, status, userId, browserTimeZone())
    const [loaded, setLoaded] = useState<{ key: string; story: LoadedStory | null }>({ key: '', story: null })
    const [failed, setFailed] = useState<string | null>(null)
    const story = loaded.key === key ? loaded.story : null

    const close = useCallback(() => {
        if (canBack) back()
        else navigate('home')
    }, [canBack, back, navigate])

    useEffect(() => {
        if (target.kind === 'home') navigate('home')
    }, [target.kind, navigate])

    useEffect(() => {
        const wanted = targetRef.current
        if (wanted.kind !== 'player' && wanted.kind !== 'community') return
        const controller = new AbortController()
        loadStory(wanted, tokenRef.current, controller.signal, zoneRef.current)
            .then(next => {
                if (!controller.signal.aborted) setLoaded({ key, story: next })
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailed(key)
            })
        return () => controller.abort()
    }, [key])

    const layout = useStoryLayout()
    const reducedMotion = usePrefersReducedMotion()
    const [today] = useState(() => localIsoDate(new Date()))
    const playerRecap = story?.kind === 'player' ? story.recap : null
    const ownStory = !!userId && playerRecap?.player.id === userId
    const storyYear = story?.recap.year ?? null
    usePreloadedSummaryCard(playerRecap?.cards.story ?? null)

    const ctx = useMemo<StoryContext>(() => ({
        viewer: !userId ? 'anonymous' : ownStory ? 'self' : 'other',
        hasOwnRecap: storyYear !== null && !!status?.me?.years.includes(storyYear),
        today,
        newestLiveYear: newestLiveYear(status) ?? storyYear ?? 0,
        layout,
        reducedMotion,
        web: IS_WEB,
    }), [userId, ownStory, storyYear, status, today, layout, reducedMotion])

    const slides = useMemo<StorySlide[]>(() => {
        if (!story) return []
        return story.kind === 'player' ? buildStory(story.recap, ctx) : buildCommunityStory(story.recap, ctx)
    }, [story, ctx])

    const tracker = useStoryTracker({
        year: playerRecap?.year ?? null,
        playerId: playerRecap?.player.id ?? null,
        source: source ?? (ownStory ? 'self' : 'link'),
        slideCount: slides.length,
        accessToken: userProfile?.accessToken ?? '',
    })

    const onSlide = useCallback((slide: StorySlide) => {
        if (playerRecap) tracker.progress(slide.key as SlideKey)
    }, [playerRecap, tracker])

    const choosing = target.kind === 'choose' ? target.year : null
    const titleYear = choosing ?? storyYear
    const title = titleYear === null ? 'UTBT Recap' : `UTBT Recap ${titleYear}`
    useDocumentTitle(playerRecap ? `${playerRecap.player.alias}'s ${title}` : story || choosing !== null ? title : null, SITE_NAME)

    const notice = story?.kind === 'community' ? story.notice : null

    return createPortal(
        <div data-modal-backdrop data-recap-story className="fixed inset-0 z-50 flex flex-col overflow-hidden" style={{ color: STORY_TEXT }}>
            <div ref={panelRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col outline-none">
                {choosing !== null ? (
                    <>
                        <StoryBackdrop palette="brand" />
                        <RecapChooser
                            year={choosing}
                            status={status}
                            userProfile={userProfile}
                            onOwn={() => (userId ? navigate('recap-player', { year: choosing, playerId: userId, source: source ?? 'self' }) : navigate('recap-year', { year: choosing, source: source ?? 'self' }))}
                            onCommunity={() => navigate('recap-year', { year: choosing, community: true, source: 'link' })}
                        />
                    </>
                ) : slides.length > 0 ? (
                    <StoryTrackerContext.Provider value={tracker}>
                        <StoryPlayer key={key} slides={slides} ctx={ctx} onClose={close} onSlide={onSlide} onFinish={tracker.finish} />
                    </StoryTrackerContext.Provider>
                ) : (
                    <>
                        <StoryBackdrop palette="classic" />
                        <p role="status" className="relative flex flex-1 items-center justify-center px-6 text-center text-sm opacity-70">
                            {failed === key ? "This Recap couldn't load. Try again later." : 'Loading…'}
                        </p>
                    </>
                )}
                {notice && (
                    <p role="status" data-recap-notice className="absolute inset-x-0 top-0 px-16 text-center text-sm font-medium" style={{ paddingTop: 'max(1.25rem, var(--safe-area-top))' }}>
                        {notice}
                    </p>
                )}
                <button
                    type="button"
                    onClick={close}
                    aria-label="Close"
                    className="absolute right-3 z-10 grid size-11 place-items-center rounded-full transition-colors hover:bg-hairline/10"
                    style={{ top: 'max(0.75rem, var(--safe-area-top))' }}
                >
                    <X className="size-5" aria-hidden />
                </button>
            </div>
        </div>,
        document.body,
    )
}
