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

const WORLD_RECORD_ICON = getMedalIcon('world record') ?? undefined

export function RecordsSlide({ slide }: SlideProps<RecordsMain>) {
    const { main } = slide
    return (
        <div className="story-body records-body" data-records-main="">
            <div className="story-col">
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
                {main.people.length > 0 && (
                    <div className="story-card records-people" data-records-people="" {...rise(4)}>
                        {main.people.map(row => (
                            <div key={row.role} className="records-person" data-records-person={row.role}>
                                <div className="records-person-who">
                                    <span className="story-micro">{row.label}</span>
                                    <PlayerInfo userId={row.person.id} alias={row.person.alias} size="sm" interactive={false} />
                                </div>
                                <div className="records-person-value">
                                    <span className="story-num">{row.value}</span>
                                    {row.detail && <span className="records-person-detail">{row.detail}</span>}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            <div className="story-col">
                <div className="story-card story-edge records-medals" data-records-medals="" {...rise(3)}>
                    <span className="story-micro">Medals earned in {main.year}</span>
                    <div className="records-mgrid">
                        {main.medals.map(medal => (
                            <div key={medal.tier} className="records-medal">
                                <img src={getMedalIcon(MEDAL_NAMES[medal.tier]) ?? undefined} alt="" width={60} height={60} />
                                <b className="story-num">{medal.count}</b>
                                <span className="story-micro">{medal.tier}</span>
                            </div>
                        ))}
                    </div>
                </div>
                {main.reign && (
                    <div className="story-card records-reign story-wide" data-records-reign="" {...rise(4)}>
                        <MapShot map={main.reign.map} size="card" className="records-reign-shot" />
                        <div className="records-reign-text">
                            <span className="story-micro">Longest reign</span>
                            <MapName label={main.reign} />
                            <span className="records-reign-sub">
                                <b className="story-num">{main.reign.days}</b> {main.reign.status}
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
