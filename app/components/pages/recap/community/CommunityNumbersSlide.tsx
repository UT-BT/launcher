import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityNumbersMain } from './communityStoryView'
import './community.css'

export function CommunityNumbersSlide({ slide }: SlideProps<CommunityNumbersMain>) {
    return (
        <ul className="community-figures" data-community-figures="">
            {slide.main.figures.map((figure, position) => (
                <li key={figure.key} className="story-card community-figure" data-figure={figure.key} {...rise(RISE_ORDER.main + position * 0.5)}>
                    <span className="story-micro">{figure.label}</span>
                    <span className="community-figure-value" data-tone={figure.tone}>{figure.value}</span>
                </li>
            ))}
        </ul>
    )
}
