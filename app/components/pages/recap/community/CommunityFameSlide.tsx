import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityFameList, CommunityFameMain } from './communityStoryView'
import './community.css'

function FameList({ list, order }: { list: CommunityFameList; order: number }) {
    const [leader, ...rest] = list.rows
    return (
        <section className="community-fame-list" data-fame-list={list.key} {...rise(order)}>
            <h3 className="community-fame-title">{list.title}</h3>
            {leader && (
                <div className="community-fame-leader">
                    <span className="community-fame-crown">1</span>
                    <PlayerInfo userId={leader.person.id} alias={leader.person.alias} size="xl" interactive={false} layout="vertical" className="community-fame-player" />
                    <span className="community-fame-lead-value">{leader.value}</span>
                </div>
            )}
            {rest.length > 0 && (
                <ol className="community-fame-rows" start={2}>
                    {rest.map((row, position) => (
                        <li key={row.person.id} className="community-fame-row">
                            <span className="community-rank">{position + 2}</span>
                            <PlayerInfo userId={row.person.id} alias={row.person.alias} size="sm" interactive={false} className="community-fame-player" />
                            <span className="community-fame-value">{row.value}</span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    )
}

export function CommunityFameSlide({ slide }: SlideProps<CommunityFameMain>) {
    const { lists } = slide.main
    return (
        <div className="community-fame" data-lists={lists.length}>
            {lists.map((list, position) => <FameList key={list.key} list={list} order={RISE_ORDER.main + position * 0.6} />)}
        </div>
    )
}
