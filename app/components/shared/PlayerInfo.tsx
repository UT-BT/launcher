import { useMemo } from 'react'
import { UserCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ActiveTitle, avatarSizeFor, getAvatarUrl } from '@/app/utils/api'
import { getAvatarBorderStyle, getTitleTextStyle } from '@/app/utils/titleStyles'
import { useTheme } from '@/app/theme/ThemeProvider'
import { isLightTheme } from '@/app/theme/themes'
import { usePatreonTier } from '@/app/utils/patreon'
import { PatreonBadge } from '@/app/components/shared/PatreonBadge'
import { NavLink } from '@/app/components/navigation/NavLink'
import { Tooltip } from '@/app/components/ui/tooltip'

interface PlayerInfoProps {
    userId?: string | number
    alias?: string | null
    title?: ActiveTitle | null
    size?: 'sm' | 'md' | 'lg' | 'xl'
    layout?: 'horizontal' | 'vertical'
    highlight?: boolean
    showYouBadge?: boolean
    friend?: boolean
    className?: string
    interactive?: boolean
    presentation?: 'full' | 'avatar' | 'name'
    avatarPx?: number
}

export const FRIEND_LABEL = 'Friend'

const FRIEND_ICON_PX: Record<NonNullable<PlayerInfoProps['size']>, number> = {
    sm: 13,
    md: 14,
    lg: 16,
    xl: 18,
}

const AVATAR_PX: Record<NonNullable<PlayerInfoProps['size']>, number> = {
    sm: 24,
    md: 32,
    lg: 48,
    xl: 72,
}

function isAvatarableUserId(userId?: string | number): userId is string | number {
    if (userId == null) return false
    return String(userId).length > 5
}

/**
 * Whether a `PlayerInfo` with this `userId` and `interactive` flag renders as a link to the player profile.
 */
export function isPlayerLinkable(userId?: string | number, interactive = true): boolean {
    return isAvatarableUserId(userId) && interactive
}

export function PlayerAvatar({ userId, alias, title, sizePx, isLight, priority = false, className }: {
    userId: string | number
    alias?: string | null
    title?: ActiveTitle | null
    sizePx: number
    isLight: boolean
    priority?: boolean
    className?: string
}) {
    const src = getAvatarUrl(userId, avatarSizeFor(sizePx))
    const fallback = `https://cdn.discordapp.com/embed/avatars/${Number(userId) % 5}.png`
    const borderStyle = useMemo(() => getAvatarBorderStyle(title, isLight), [title, isLight])
    return (
        <img
            src={src}
            alt={alias || String(userId)}
            width={sizePx}
            height={sizePx}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
            style={{
                width: sizePx,
                height: sizePx,
                objectFit: 'cover',
                ...borderStyle,
            }}
            className={cn('rounded-full shrink-0', className)}
            onError={e => { (e.target as HTMLImageElement).src = fallback }}
        />
    )
}

export function openPlayer(userId: string | number) {
    window.dispatchEvent(new CustomEvent('open-player', { detail: { userId } }))
}

export function PlayerInfo({
    userId, alias, title,
    size = 'md', layout = 'horizontal',
    highlight, showYouBadge, friend = false, className, interactive = true, presentation = 'full', avatarPx,
}: PlayerInfoProps) {
    const { themeId } = useTheme()
    const isLight = isLightTheme(themeId)
    const displayName = (alias && alias.trim()) || (userId != null ? String(userId) : 'Unknown')
    const titleStyle = useMemo(() => getTitleTextStyle(title, isLight), [title, isLight])
    const isAvatarable = isAvatarableUserId(userId)
    const sizePx = avatarPx ?? AVATAR_PX[size]
    const patreonTier = usePatreonTier(userId)

    const nameSizeClass = size === 'xl' ? 'text-lg' : size === 'lg' ? 'text-base' : size === 'sm' ? 'text-xs' : 'text-sm'
    const titleSizeClass = size === 'xl' || size === 'lg' ? 'text-xs' : 'text-[11px]'

    const isClickable = isPlayerLinkable(userId, interactive)

    const wrapperClass = cn(
        presentation === 'avatar'
            ? 'inline-flex items-center'
            : layout === 'vertical'
                ? 'flex flex-col items-center gap-1.5'
                : 'flex items-center gap-2.5',
        'min-w-0 max-w-full w-fit',
        isClickable && 'cursor-pointer hover:opacity-80 transition-opacity',
        className,
    )

    const nameBlock = (
        <div className={cn('flex flex-col min-w-0 leading-tight', layout === 'vertical' && 'items-center')}>
            <div className="flex min-w-0 max-w-full items-center gap-1.5">
                <span className={cn(
                    'font-semibold truncate',
                    nameSizeClass,
                    highlight ? 'text-emerald-200' : 'text-foreground',
                    isClickable && 'hover:underline underline-offset-2',
                )}>
                    {displayName}
                </span>
                {patreonTier !== 0 && <PatreonBadge tier={patreonTier} size={size === 'xl' ? 'lg' : size} />}
                {friend && (
                    <Tooltip content={FRIEND_LABEL} className="shrink-0">
                        <span role="img" aria-label={FRIEND_LABEL} className="inline-flex" data-friend-icon>
                            <UserCheck aria-hidden style={{ width: FRIEND_ICON_PX[size], height: FRIEND_ICON_PX[size] }} className="text-accent-300" />
                        </span>
                    </Tooltip>
                )}
                {showYouBadge && (
                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        You
                    </span>
                )}
            </div>
            {title && (
                <span className={cn(titleSizeClass, 'truncate', layout === 'vertical' && 'leading-tight')} style={titleStyle}>
                    {title.name}
                </span>
            )}
        </div>
    )

    const avatarBody = presentation === 'avatar' ? (
        isAvatarable ? (
            <PlayerAvatar userId={userId!} alias={alias} title={title} sizePx={sizePx} isLight={isLight} />
        ) : (
            <span
                className="inline-flex items-center justify-center rounded-full bg-hairline/10 border border-hairline/10 text-[9px] font-bold text-foreground uppercase"
                style={{ width: sizePx, height: sizePx }}
            >
                {displayName.slice(0, 1)}
            </span>
        )
    ) : null

    const body = presentation === 'avatar'
        ? avatarBody
        : presentation === 'name'
            ? nameBlock
            : (
                <>
                    {isAvatarable && (
                        <PlayerAvatar userId={userId!} alias={alias} title={title} sizePx={sizePx} isLight={isLight} />
                    )}
                    {nameBlock}
                </>
            )

    const outerClass = presentation === 'avatar'
        ? cn(wrapperClass, highlight && 'rounded-full ring-1 ring-emerald-400/70')
        : wrapperClass

    const Wrapper = presentation === 'name' || presentation === 'avatar' ? 'span' : 'div'

    if (!isClickable) {
        return (
            <Wrapper className={outerClass} aria-label={presentation === 'avatar' ? displayName : undefined}>
                {body}
            </Wrapper>
        )
    }

    return (
        <NavLink
            as={Wrapper}
            view="player-detail"
            params={{ playerId: String(userId) }}
            onActivate={() => openPlayer(userId!)}
            className={outerClass}
            ariaLabel={presentation === 'avatar' ? displayName : undefined}
        >
            {body}
        </NavLink>
    )
}
