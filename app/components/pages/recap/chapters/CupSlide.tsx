import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { getMedalIcon } from '@/app/utils/medals'
import { formatCount } from '../storyFormat'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CupCrewMain, CupMain, CupPlayerMain, CupPredictions, CupPredictorMain } from './cupView'
import './cup.css'

const MEDAL_ALT = { gold: 'Gold medal', silver: 'Silver medal', bronze: 'Bronze medal' } as const

const FEW_STEPS = 2

function recordStat(line: string): { unit: string; value: string } {
    const [unit, ...value] = line.split(' ')
    return { unit: unit.toLowerCase(), value: value.join(' ') }
}

function BestCallCard({ predictions, order }: { predictions: CupPredictions | null; order: number }) {
    if (!predictions?.bestCall) return null
    return (
        <div className="story-card cup-call" data-cup-predictions="" {...rise(order)}>
            <span className="story-micro">Best Call</span>
            <span className="cup-call-label">{predictions.bestCall.label}</span>
            <span className="cup-call-payout">paid {predictions.bestCall.payout}</span>
        </div>
    )
}

function PlayerMain({ main }: { main: CupPlayerMain }) {
    const medal = main.medal ? getMedalIcon(`${main.medal} medal`) : null
    return (
        <div className="story-body cup-body" data-cup-variant="player">
            <div className="cup-hero">
                <div className="cup-podium" {...rise(RISE_ORDER.main)}>
                    {medal && main.medal && <img className="cup-medal" src={medal} alt={MEDAL_ALT[main.medal]} draggable={false} />}
                    <div className="cup-team">
                        {main.medal && <span className="cup-title">{main.title}</span>}
                        {main.team && <span className="cup-name">{main.team.name}</span>}
                        {main.team && main.team.members.length > 0 && (
                            <span className="cup-members">
                                {main.team.members.map(member => (
                                    <PlayerInfo key={member.id} userId={member.id} alias={member.alias} size="lg" interactive={false} />
                                ))}
                            </span>
                        )}
                    </div>
                </div>
                {main.record.length > 0 && (
                    <div className="cup-record" {...rise(RISE_ORDER.main + 1)}>
                        {main.record.map(line => {
                            const stat = recordStat(line)
                            return <DisplayNumber key={line} value={stat.value} unit={stat.unit} className="cup-stat" />
                        })}
                    </div>
                )}
                {main.predictions && (
                    <span className="cup-bets-line" data-cup-predictions="" {...rise(RISE_ORDER.main + 2)}>{main.predictions.line}</span>
                )}
            </div>
            {main.steps.length > 0 && (
                <ol className="story-card cup-path" data-cup-path="" data-few={main.steps.length <= FEW_STEPS ? '' : undefined} {...rise(RISE_ORDER.main + 1)}>
                    {main.steps.map((step, position) => (
                        <li key={`${position}:${step.round}`} className="cup-step" data-lost={step.lost ? '' : undefined}>
                            <span className="cup-dot" />
                            <span className="cup-step-text">
                                <span className="cup-round">{step.round}</span>
                                {step.title && <span className="cup-opponent">{step.title}</span>}
                            </span>
                            {step.score && <span className="cup-score story-num">{step.score}</span>}
                        </li>
                    ))}
                </ol>
            )}
        </div>
    )
}

function CrewMain({ main }: { main: CupCrewMain }) {
    return (
        <div className="story-body" data-cup-variant="crew">
            <div className="story-col">
                <DisplayNumber value={formatCount(main.covered)} unit={main.unit} rise={RISE_ORDER.main} className="cup-display" />
                <ul className="cup-roles" {...rise(RISE_ORDER.main + 1)}>
                    {main.roles.map(role => <li key={role} className="cup-role">{role}</li>)}
                </ul>
            </div>
            <BestCallCard predictions={main.predictions} order={RISE_ORDER.main + 1} />
        </div>
    )
}

function PredictorMain({ main }: { main: CupPredictorMain }) {
    return (
        <div className="story-body" data-cup-variant="predictor">
            <div className="story-col">
                <DisplayNumber value={formatCount(main.bets)} unit={main.unit} rise={RISE_ORDER.main} className="cup-display" />
            </div>
            <BestCallCard predictions={main.predictions} order={RISE_ORDER.main + 1} />
        </div>
    )
}

export function CupSlide({ slide }: SlideProps<CupMain>) {
    const main = slide.main
    if (main.variant === 'player') return <PlayerMain main={main} />
    if (main.variant === 'crew') return <CrewMain main={main} />
    return <PredictorMain main={main} />
}
