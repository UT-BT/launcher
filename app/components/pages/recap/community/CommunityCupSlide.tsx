import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { getMedalIcon } from '@/app/utils/medals'
import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityCupMain, CommunityPodiumPlace } from './communityStoryView'
import './community.css'

const MEDAL_ALT = { gold: 'Gold medal', silver: 'Silver medal', bronze: 'Bronze medal' } as const

function Members({ entry }: { entry: CommunityPodiumPlace }) {
    if (entry.members.length === 0) return null
    return (
        <span className="community-cup-members">
            {entry.members.map(member => <PlayerInfo key={member.id} userId={member.id} alias={member.alias} size="sm" interactive={false} />)}
        </span>
    )
}

function Medal({ entry, className }: { entry: CommunityPodiumPlace; className: string }) {
    const icon = getMedalIcon(`${entry.medal} medal`)
    return icon ? <img className={className} src={icon} alt={MEDAL_ALT[entry.medal]} draggable={false} /> : null
}

export function CommunityCupSlide({ slide }: SlideProps<CommunityCupMain>) {
    const { event, podium } = slide.main
    const [first, ...rest] = podium
    return (
        <div className="story-body community-cup" data-community-cup="">
            <div className="community-cup-champion" data-podium-place={first.place} {...rise(RISE_ORDER.main)}>
                <Medal entry={first} className="community-cup-medal" />
                <span className="community-cup-team">
                    <span className="story-chip">{first.place === 1 ? 'Champions' : event}</span>
                    <span className="community-cup-name">{first.name}</span>
                    {first.place === 1 && <span className="community-cup-event">{event}</span>}
                    <Members entry={first} />
                </span>
            </div>
            {rest.length > 0 && (
                <ol className="community-cup-rest" {...rise(RISE_ORDER.main + 1)}>
                    {rest.map(entry => (
                        <li key={entry.place} className="community-cup-place" data-podium-place={entry.place}>
                            <Medal entry={entry} className="community-cup-medal-small" />
                            <span className="community-cup-team">
                                <span className="community-cup-place-name">{entry.name}</span>
                                <Members entry={entry} />
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </div>
    )
}
