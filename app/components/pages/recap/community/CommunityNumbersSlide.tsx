import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityNumbersMain } from './communityStoryView'
import './community.css'

export function CommunityNumbersSlide({ slide }: SlideProps<CommunityNumbersMain>) {
    const [hero, ...rest] = slide.main.figures
    return (
        <div className="community-figures" data-community-figures="" data-count={rest.length}>
            {hero && (
                <div className="community-figures-hero" data-figure={hero.key} {...rise(RISE_ORDER.main)}>
                    <DisplayNumber value={hero.value} />
                    <span className="community-figures-hero-label">{hero.label}</span>
                </div>
            )}
            {rest.length > 0 && (
                <ul className="community-figures-list">
                    {rest.map((figure, position) => (
                        <li key={figure.key} className="community-figure" data-figure={figure.key} {...rise(RISE_ORDER.main + 1 + position)}>
                            <span className="community-figure-value">{figure.value}</span>
                            <span className="story-micro">{figure.label}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
