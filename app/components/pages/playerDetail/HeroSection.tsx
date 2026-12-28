import { Gauge, ShieldAlert, Twitch, Trophy, Activity, MapIcon, Clock, MessageSquare } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatAddedDate } from '@/app/utils/format'
import { getAvatarBorderStyle, getTitleTextStyle } from '@/app/utils/titleStyles'
import { avatarSizeFor, getAvatarUrl, type UserSummary, type UserSummaryRush } from '@/app/utils/api'
import { RecapProfileChip } from '@/app/components/recap/RecapProfileChip'
import { PatreonBadge } from '@/app/components/shared/PatreonBadge'
import { ROLE_LABELS } from '@/app/utils/roles'
import { usePatreonTier } from '@/app/utils/patreon'
import { formatRush } from '@/app/utils/rush'
import { PLACE_LOOKS } from '@/app/components/pages/rushRating/kindLook'

const AVATAR_PX = 128

interface HeroSectionProps {
    userId: string | number
    summary: UserSummary | null
    loading: boolean
    isSelf: boolean
    chart?: React.ReactNode
    actions?: React.ReactNode
    onChangeTitle?: () => void
    onOpenRush?: () => void
}

function formatHoursShort(seconds: number): string {
    const hours = seconds / 3600
    if (hours >= 1000) return `${(hours / 1000).toFixed(1)}k h`
    if (hours >= 10) return `${Math.round(hours)} h`
    if (hours >= 1) return `${hours.toFixed(1)} h`
    const minutes = Math.round(seconds / 60)
    return `${minutes} m`
}

function banUntilLabel(end: string | null | undefined): string | null {
    if (!end) return null
    const d = new Date(end)
    if (isNaN(d.getTime())) return null
    const yearsOut = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 365)
    if (yearsOut >= 50) return 'Permanent'
    return formatAddedDate(end)
}

export function HeroSection({ userId, summary, loading, isSelf, chart, actions, onChangeTitle, onOpenRush }: HeroSectionProps) {
    const profile = summary?.profile
    const title = profile?.active_title ?? null
    const alias = profile?.alias || (loading ? null : String(userId))
    const fallback = `https://cdn.discordapp.com/embed/avatars/${Number(userId) % 5}.png`
    const role = profile?.utbt_role ? ROLE_LABELS[profile.utbt_role] : null
    const patreonTier = usePatreonTier(userId)
    const ban = profile?.active_ban ?? null
    const banReason = ban?.reason ?? null
    const banStart = ban?.start ?? null
    const banUntil = banUntilLabel(ban?.end)

    const counts = summary?.counts
    const rush = summary?.rush && summary.rush.rating > 0 ? summary.rush : null

    return (
        <div className="bg-card/30 border border-hairline/5 rounded-xl p-5 space-y-4 shrink-0">
            <div className="flex items-center gap-5 min-w-0">
                <img
                    src={getAvatarUrl(userId, avatarSizeFor(AVATAR_PX))}
                    alt={alias ?? String(userId)}
                    width={AVATAR_PX}
                    height={AVATAR_PX}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    style={{
                        width: AVATAR_PX,
                        height: AVATAR_PX,
                        objectFit: 'cover',
                        ...getAvatarBorderStyle(title),
                    }}
                    className="rounded-full shrink-0"
                    onError={e => { (e.target as HTMLImageElement).src = fallback }}
                />

                <div className="flex-1 min-w-0 flex flex-col gap-2">
                    <div className="flex flex-col leading-tight min-w-0">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <h1 className="text-3xl font-bold text-foreground truncate">
                                {alias ?? '…'}
                            </h1>
                            {patreonTier !== 0 && (
                                <span className="translate-y-[2px]">
                                    <PatreonBadge tier={patreonTier} size="lg" />
                                </span>
                            )}
                            {role && (
                                <span className={cn(
                                    'inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider translate-y-[3px]',
                                    role.className,
                                )}>
                                    {role.label}
                                </span>
                            )}
                            {isSelf && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold uppercase tracking-wider translate-y-[3px]">
                                    You
                                </span>
                            )}
                        </div>
                        {title ? (
                            isSelf && onChangeTitle ? (
                                <button
                                    type="button"
                                    onClick={onChangeTitle}
                                    style={getTitleTextStyle(title)}
                                    className="text-sm truncate mt-0.5 text-left self-start max-w-full cursor-pointer hover:opacity-80 transition-opacity"
                                    title="Change title"
                                >
                                    {title.name}
                                </button>
                            ) : (
                                <span className="text-sm truncate mt-0.5" style={getTitleTextStyle(title)}>
                                    {title.name}
                                </span>
                            )
                        ) : isSelf && onChangeTitle ? (
                            <button
                                type="button"
                                onClick={onChangeTitle}
                                className="text-sm truncate mt-0.5 text-left self-start max-w-full text-muted-foreground cursor-pointer hover:text-foreground underline decoration-dashed underline-offset-4 decoration-hairline/30 transition-colors"
                            >
                                Pick a title
                            </button>
                        ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                        {profile?.registered_at && <span>Joined {formatAddedDate(profile.registered_at)}</span>}
                        {profile?.twitch_url && (
                            <a
                                href={profile.twitch_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex touch:min-h-11 items-center gap-1.5 font-medium text-purple-300 underline-offset-4 hover:underline"
                            >
                                <Twitch className="size-4" aria-hidden />
                                Twitch
                            </a>
                        )}
                        <RecapProfileChip userId={userId} />
                    </div>
                    {actions}
                </div>
            </div>

            {ban && (
                <div className="flex items-start gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300">
                    <ShieldAlert className="size-5 shrink-0 mt-0.5" />
                    <div className="space-y-2 min-w-0">
                        <div className="font-bold uppercase tracking-wider text-xs">Banned</div>
                        {banReason && <p className="text-sm text-red-200/90 leading-relaxed">{banReason}</p>}
                        {(banStart || banUntil) && (
                            <div className="flex flex-wrap gap-x-6 gap-y-1.5">
                                {banStart && (
                                    <div className="flex flex-col leading-tight">
                                        <span className="text-[10px] uppercase tracking-wider text-red-300/60">Banned</span>
                                        <span className="text-xs font-medium text-red-200/90">{formatAddedDate(banStart)}</span>
                                    </div>
                                )}
                                {banUntil && (
                                    <div className="flex flex-col leading-tight">
                                        <span className="text-[10px] uppercase tracking-wider text-red-300/60">Until</span>
                                        <span className="text-xs font-medium text-red-200/90">{banUntil}</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className={cn('grid grid-cols-2 sm:grid-cols-3 gap-2', rush ? 'xl:grid-cols-[1fr_1.3fr_1fr_1fr_1fr_1fr]' : 'xl:grid-cols-5')}>
                {rush && <RushStat rush={rush} onOpen={onOpenRush} />}
                <HeroStat
                    icon={Activity}
                    label="Total Caps"
                    value={loading ? null : counts ? (counts.total_caps ?? 0).toLocaleString() : '—'}
                    subtext={counts ? `${(counts.verified_caps ?? 0).toLocaleString()} verified · ${(counts.certified_caps ?? 0).toLocaleString()} certified` : undefined}
                    accent="text-blue-300"
                />
                <HeroStat
                    icon={MapIcon}
                    label="Maps Capped"
                    value={loading ? null : counts ? (counts.unique_maps ?? 0).toLocaleString() : '—'}
                    subtext={counts ? `${(counts.uncapped_maps ?? 0).toLocaleString()} left` : undefined}
                    accent="text-foreground"
                />
                <HeroStat
                    icon={Trophy}
                    label="World Records"
                    value={loading ? null : counts ? (counts.wr_count ?? 0).toLocaleString() : '—'}
                    accent="text-yellow-300"
                />
                <HeroStat
                    icon={Clock}
                    label="Total Playtime"
                    value={loading ? null : counts ? `${Math.round((counts.total_playtime_seconds ?? 0) / 3600).toLocaleString()} h` : '—'}
                    subtext={counts && (counts.spectator_playtime_seconds ?? 0) > 0
                        ? `${formatHoursShort(counts.spectator_playtime_seconds)} spec`
                        : undefined}
                    accent="text-amber-300"
                />
                <HeroStat
                    icon={MessageSquare}
                    label="Reviews"
                    value={loading ? null : counts ? (counts.map_review_count ?? 0).toLocaleString() : '—'}
                    accent="text-purple-300"
                />
            </div>

            {chart && <div className="h-[180px]">{chart}</div>}
        </div>
    )
}

function RushStat({ rush, onOpen }: { rush: UserSummaryRush; onOpen?: () => void }) {
    const ranked = rush.rank !== null
    return (
        <HeroStat
            icon={Gauge}
            label={ranked ? 'Rush Rank' : 'Rush Rating'}
            value={ranked ? `#${formatRush(rush.rank)}` : formatRush(rush.rating)}
            subtext={ranked ? `${formatRush(rush.rating)} Rush Rating` : undefined}
            accent={PLACE_LOOKS[rush.rank ?? 0]?.text ?? 'text-accent-300'}
            onClick={onOpen}
        />
    )
}

function HeroStat({ icon: Icon, label, value, subtext, accent, onClick }: {
    icon: typeof Activity
    label: string
    value: string | null
    subtext?: string
    accent: string
    onClick?: () => void
}) {
    const Box = onClick ? 'button' : 'div'
    return (
        <Box
            type={onClick && 'button'}
            onClick={onClick}
            className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-md bg-hairline/[0.02] border border-hairline/5 text-left',
                onClick && 'cursor-pointer transition-colors hover:border-hairline/20 hover:bg-hairline/5',
            )}
        >
            <Icon className={cn('size-4 shrink-0', accent)} />
            <div className="min-w-0 flex flex-col leading-tight">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground leading-tight">{label}</span>
                {value === null ? (
                    <span className="h-4 w-14 bg-hairline/5 rounded animate-pulse mt-0.5" />
                ) : (
                    <span className={cn('font-mono tabular-nums font-bold text-base leading-none mt-0.5', accent)}>{value}</span>
                )}
                {subtext && (
                    <span className="text-[9px] text-muted-foreground/70 leading-tight mt-0.5">{subtext}</span>
                )}
            </div>
        </Box>
    )
}
