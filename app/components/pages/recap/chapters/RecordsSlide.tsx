import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { getMedalIcon } from '@/app/utils/medals'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import { MapName, MapShot } from './recordsMapShot'
import type { MedalTier, RecordsMain } from './recordsView'
import './records.css'

const MEDAL_NAMES: Record<MedalTier, string> = {
    champion: 'champion medal',
    gold: 'gold medal',
    silver: 'silver medal',
    bronze: 'bronze medal',
}

const MEDAL_LABELS: Record<MedalTier, string> = {
    champion: 'Champion',
    gold: 'Gold',
    silver: 'Silver',
    bronze: 'Bronze',
}

const WORLD_RECORD_ICON = getMedalIcon('world record') ?? undefined

export function RecordsSlide({ slide }: SlideProps<RecordsMain>) {
    const { main } = slide
    const hasList = main.people.length > 0 || main.reign !== null
    return (
        <div className="story-body records-body" data-records-main="" data-list={hasList ? '' : undefined}>
            <div className="records-left">
                <div className="records-hero" {...rise(2)}>
                    <img className="records-wr" src={WORLD_RECORD_ICON} alt="World record" width={140} height={140} />
                    <DisplayNumber value={main.total} />
                </div>
                <div className="story-chips" {...rise(3)}>
                    {main.counts.map(count => (
                        <span key={count.label} className="story-chip">
                            {count.label}
                            <b className="story-num records-chip-num">{count.value}</b>
                        </span>
                    ))}
                </div>
                <div className="records-medals" data-records-medals="" {...rise(4)}>
                    <span className="story-micro">Medals Earned in {main.year}</span>
                    <div className="records-mgrid">
                        {main.medals.map(medal => (
                            <div key={medal.tier} className="records-medal" data-tier={medal.tier}>
                                <img src={getMedalIcon(MEDAL_NAMES[medal.tier]) ?? undefined} alt="" width={80} height={80} />
                                <span className="records-medal-text">
                                    <b className="story-num">{medal.count}</b>
                                    <span>{MEDAL_LABELS[medal.tier]}</span>
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            {hasList && (
                <div className="records-list" {...rise(4)}>
                    {main.people.map(row => (
                        <div key={row.role} className="records-row" data-records-person={row.role}>
                            <div className="records-row-who">
                                <span className="story-micro">{row.label}</span>
                                <PlayerInfo userId={row.person.id} alias={row.person.alias} size="md" interactive={false} />
                            </div>
                            <div className="records-row-value">
                                <span className="story-num">{row.value}</span>
                                {row.detail && <span className="records-row-detail">{row.detail}</span>}
                            </div>
                        </div>
                    ))}
                    {main.reign && (
                        <div className="records-row records-reign story-wide" data-records-reign="">
                            <MapShot map={main.reign.map} size="card" className="records-reign-shot" />
                            <div className="records-row-who">
                                <span className="story-micro">Longest Reign</span>
                                <MapName label={main.reign} />
                            </div>
                            <div className="records-row-value">
                                <span className="story-num">{main.reign.days}</span>
                                <span className="records-row-detail">{main.reign.status}</span>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
