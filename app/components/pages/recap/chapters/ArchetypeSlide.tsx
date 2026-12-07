import type { CSSProperties } from 'react'
import { badgeFor } from '../badges/badges'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import type { ArchetypeMain } from './archetypeView'
import './archetype.css'

const BADGE_PX = 230

export function ArchetypeSlide({ slide }: SlideProps<ArchetypeMain>) {
    const { archetype, name, roast, traits } = slide.main
    return (
        <div className="recap-arch" data-archetype={archetype}>
            <img
                className="recap-arch-badge"
                data-arch-badge=""
                src={badgeFor(archetype)}
                alt=""
                width={BADGE_PX}
                height={BADGE_PX}
                decoding="async"
                {...rise(1)}
            />
            <h2 className="recap-arch-name" {...rise(3)}>{name}</h2>
            <p className="recap-arch-roast" data-arch-roast="" {...rise(4)}>{roast}</p>
            {traits.length > 0 && (
                <div className="story-card story-edge recap-arch-traits" data-arch-traits="" {...rise(5)}>
                    <span className="story-micro">Why This Type</span>
                    {traits.map((trait, position) => (
                        <div key={trait.key} className="recap-arch-trait" data-arch-trait={trait.key}>
                            <span className="recap-arch-trait-name">{trait.name}</span>
                            <span className="recap-arch-bar">
                                <i style={{ '--arch-share': trait.share, '--arch-order': position } as CSSProperties} />
                            </span>
                            <span className="recap-arch-trait-pct story-num">{trait.topPct}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
