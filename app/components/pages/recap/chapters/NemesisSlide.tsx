import type { CSSProperties } from 'react'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import type { NemesisMain } from './nemesisView'
import { MapName, MapShot } from './recordsMapShot'
import './nemesis.css'

export function NemesisSlide({ slide }: SlideProps<NemesisMain>) {
    const { main } = slide
    return (
        <div className="story-body nemesis-body" data-nemesis-main="">
            <div className="nemesis-shot-wrap" {...rise(2)}>
                <MapShot map={main.map} size="hero" className="nemesis-shot">
                    <span className="nemesis-stamp">Nemesis</span>
                </MapShot>
            </div>
            <div className="story-col">
                <DisplayNumber value={main.deaths} unit="Deaths" rise={2} />
                <div className="story-chips" {...rise(3)}>
                    <span className="story-chip">{main.caps}</span>
                </div>
                {main.runnersUp.length > 0 && (
                    <div className="story-card nemesis-list story-wide" data-nemesis-runners-up="" {...rise(4)}>
                        <span className="story-micro">Also out to get you</span>
                        {main.runnersUp.map((runnerUp, position) => (
                            <div key={runnerUp.map} className="nemesis-row">
                                <MapName label={runnerUp} />
                                <span className="nemesis-bar">
                                    <i style={{ '--nemesis-share': runnerUp.share, '--nemesis-order': position } as CSSProperties} />
                                </span>
                                <span className="story-num nemesis-row-deaths">{runnerUp.deaths}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
