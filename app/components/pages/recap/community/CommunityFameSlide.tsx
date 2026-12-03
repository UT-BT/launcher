import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityFameList, CommunityFameMain } from './communityStoryView'
import './community.css'

function FameList({ list, order }: { list: CommunityFameList; order: number }) {
    return (
        <section className="story-card story-edge community-fame-list" data-fame-list={list.key} {...rise(order)}>
            <h3 className="story-micro community-fame-title">{list.title}</h3>
            <ol className="community-fame-rows">
                {list.rows.map((row, position) => (
                    <li key={row.person.id} className="community-fame-row">
                        <span className="community-rank">{position + 1}</span>
                        <PlayerInfo userId={row.person.id} alias={row.person.alias} size="sm" interactive={false} className="community-fame-player" />
                        <span className="community-fame-value story-num" data-tone={list.tone}>{row.value}</span>
                    </li>
                ))}
            </ol>
        </section>
    )
}

export function CommunityFameSlide({ slide }: SlideProps<CommunityFameMain>) {
    const { lists } = slide.main
    return (
        <div className="community-fame" data-lists={lists.length}>
            {lists.map((list, position) => <FameList key={list.key} list={list} order={RISE_ORDER.main + position * 0.5} />)}
        </div>
    )
}
