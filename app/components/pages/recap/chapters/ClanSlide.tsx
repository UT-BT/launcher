import type { CSSProperties } from 'react'
import { Crown, Flag, Trophy } from 'lucide-react'
import { TeamAvatar } from '@/app/components/pages/teams/TeamAvatar'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { cn } from '@/lib/utils'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import type { ClanMain, ClanRosterRow } from './clanView'
import './clanSlide.css'

function RosterRow({ row, order }: { row: ClanRosterRow; order: number }) {
    return (
        <div className={cn('recap-clan-row', row.me && 'recap-clan-row-me')} data-clan-member={row.id} data-me={row.me ? '' : undefined}>
            <span className="recap-clan-who">
                <PlayerInfo userId={row.id} alias={row.alias} size="sm" interactive={false} />
                {row.founder && <Crown className="recap-clan-crown" aria-label="Founder" size={13} />}
            </span>
            <span className="recap-clan-bar" aria-hidden>
                <i style={{ '--w': row.bar, '--g': order } as CSSProperties} />
            </span>
            <span className="story-num recap-clan-num" data-tone="caps">{row.caps}</span>
            <span className="story-num recap-clan-num story-wide" data-tone="playtime">{row.hours}</span>
            <span className="story-num recap-clan-num story-wide" data-tone="records">{row.wrs}</span>
        </div>
    )
}

export function ClanSlide({ slide }: SlideProps<ClanMain>) {
    const main = slide.main
    return (
        <div className="story-body recap-clan-body" data-clan={main.id}>
            <div className="recap-clan-crest">
                <span className="recap-clan-ring" {...rise(2)}>
                    <TeamAvatar team={{ id: main.id, name: main.name, has_avatar: true, avatar_updated: null }} className="recap-clan-avatar" />
                </span>
                <div className="recap-clan-id">
                    <span className="story-micro" {...rise(2)}>Clan · [{main.tag}]</span>
                    <span className="recap-clan-name" {...rise(3)}>{main.name}</span>
                    <div className="story-chips" {...rise(4)}>
                        {main.founder?.me && <span className="story-chip" data-clan-founder-chip=""><Crown aria-hidden size={13} />Founder</span>}
                        <span className="story-chip" data-clan-rank=""><Trophy aria-hidden size={13} />{main.rank}</span>
                    </div>
                    <dl className="recap-clan-facts" {...rise(5)}>
                        {main.founder && !main.founder.me && (
                            <>
                                <dt>Founder</dt>
                                <dd data-clan-founder={main.founder.id}>
                                    <PlayerInfo userId={main.founder.id} alias={main.founder.alias} presentation="name" size="sm" interactive={false} />
                                </dd>
                            </>
                        )}
                        {main.top && (
                            <>
                                <dt>Top capper</dt>
                                <dd data-clan-top={main.top.id}>
                                    {main.top.me
                                        ? <span className="recap-clan-you">You</span>
                                        : <PlayerInfo userId={main.top.id} alias={main.top.alias} presentation="name" size="sm" interactive={false} />}
                                    <span className="story-num" data-tone="caps"><Flag aria-hidden size={11} />{main.top.caps}</span>
                                </dd>
                            </>
                        )}
                        {main.share && (
                            <>
                                <dt>Your share</dt>
                                <dd className="recap-clan-share" data-clan-share="">
                                    <span><b className="story-num" data-tone="caps">{main.share.caps}</b> caps</span>
                                    <span><b className="story-num" data-tone="playtime">{main.share.hours}</b> hours</span>
                                    <span><b className="story-num" data-tone="records">{main.share.wrs}</b> WRs</span>
                                </dd>
                            </>
                        )}
                    </dl>
                </div>
            </div>
            <div className="story-card story-edge recap-clan-roster" data-clan-roster="" {...rise(3)}>
                <div className="recap-clan-row recap-clan-head" aria-hidden>
                    <span className="story-micro">Members</span>
                    <span />
                    <span className="story-micro recap-clan-num">Caps</span>
                    <span className="story-micro recap-clan-num story-wide">Hours</span>
                    <span className="story-micro recap-clan-num story-wide">WRs</span>
                </div>
                {main.roster.map((row, order) => <RosterRow key={row.id} row={row} order={order} />)}
                {main.more > 0 && <span className="story-micro recap-clan-more" data-clan-more={main.more}>+{main.more} more</span>}
            </div>
        </div>
    )
}
