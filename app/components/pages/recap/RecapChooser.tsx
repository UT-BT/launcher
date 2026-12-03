import { ArrowRight, LogIn, UserRound, Users } from 'lucide-react'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { platformAuth } from '@/app/platform'
import type { RecapStatus, UserProfile } from '@/app/utils/api'
import { useBroadcastFonts } from '@/app/components/broadcast/broadcastFonts'
import { rise } from './visual/motion'
import './chooser.css'

export interface RecapChooserProps {
    year: number
    status: RecapStatus | null
    userProfile?: UserProfile
    onOwn: () => void
    onCommunity: () => void
}

type OwnState = 'ready' | 'login' | 'none'

function ownState(year: number, status: RecapStatus | null, userProfile?: UserProfile): OwnState {
    if (status?.me?.years.includes(year)) return 'ready'
    if (status?.me || userProfile?.id) return 'none'
    return 'login'
}

function OwnCard({ year, state, userProfile, onOwn }: { year: number; state: OwnState; userProfile?: UserProfile; onOwn: () => void }) {
    return (
        <article className="recap-choice" data-choice="own" data-state={state} {...rise(2)}>
            <span className="recap-choice-art" aria-hidden>
                {state === 'ready' && userProfile?.id && <PlayerInfo userId={userProfile.id} alias={userProfile.alias ?? ''} presentation="avatar" size="xl" interactive={false} />}
                {state === 'ready' && !userProfile?.id && <UserRound className="recap-choice-icon" />}
                {state === 'none' && <UserRound className="recap-choice-icon" />}
                {state === 'login' && <LogIn className="recap-choice-icon" />}
            </span>
            <span className="recap-choice-kicker">Just you</span>
            <h3 className="recap-choice-title">Your Recap</h3>
            <p className="recap-choice-line">
                {state === 'ready' && `Your ${year} on UTBT: your caps, your maps, your records.`}
                {state === 'login' && `Log in with Discord to see your ${year} on UTBT.`}
                {state === 'none' && `There's no ${year} Recap for this account.`}
            </p>
            {state === 'ready' && (
                <button type="button" className="recap-choice-cta" onClick={onOwn}>
                    Open Your Recap
                    <ArrowRight aria-hidden className="size-4" />
                </button>
            )}
            {state === 'login' && (
                <button type="button" className="recap-choice-cta" onClick={() => void platformAuth.login()}>
                    Log In to See Yours
                    <LogIn aria-hidden className="size-4" />
                </button>
            )}
            {state === 'none' && <span className="recap-choice-cta" aria-disabled="true">No Recap This Year</span>}
        </article>
    )
}

function CommunityCard({ year, onCommunity }: { year: number; onCommunity: () => void }) {
    return (
        <article className="recap-choice" data-choice="community" data-state="ready" {...rise(3)}>
            <span className="recap-choice-art" aria-hidden>
                <Users className="recap-choice-icon" />
            </span>
            <span className="recap-choice-kicker">Everyone</span>
            <h3 className="recap-choice-title">The Community&apos;s Recap</h3>
            <p className="recap-choice-line">{`UTBT's ${year}: the hours, the maps and the hall of fame.`}</p>
            <button type="button" className="recap-choice-cta" onClick={onCommunity}>
                Open the Community Recap
                <ArrowRight aria-hidden className="size-4" />
            </button>
        </article>
    )
}

export function RecapChooser({ year, status, userProfile, onOwn, onCommunity }: RecapChooserProps) {
    useBroadcastFonts()
    const state = ownState(year, status, userProfile)
    return (
        <div className="recap-chooser" data-recap-chooser="">
            <header className="recap-chooser-head" {...rise(0)}>
                <span className="story-section">UTBT Recap {year}</span>
                <h2 className="recap-chooser-title">
                    <span className="recap-chooser-year">{year}</span>
                    <span>is wrapped. Which story first?</span>
                </h2>
            </header>
            <div className="recap-chooser-cards">
                <OwnCard year={year} state={state} userProfile={userProfile} onOwn={onOwn} />
                <CommunityCard year={year} onCommunity={onCommunity} />
            </div>
        </div>
    )
}
