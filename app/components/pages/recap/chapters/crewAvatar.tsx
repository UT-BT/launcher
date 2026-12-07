import type { SyntheticEvent } from 'react'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { avatarSizeFor, getAvatarUrl, type Person } from '@/app/utils/api'
import { cn } from '@/lib/utils'
import './crew.css'

function fallBack(event: SyntheticEvent<HTMLImageElement>, id: string) {
    const fallback = `https://cdn.discordapp.com/embed/avatars/${Number(id) % 5}.png`
    if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback
}

export function RingedAvatar({ person, maxPx, className, side }: {
    person: Person
    maxPx: number
    className?: string
    side?: 'me' | 'them'
}) {
    return (
        <span className={cn('recap-ring', className)} data-ring-side={side}>
            <img
                src={getAvatarUrl(person.id, avatarSizeFor(maxPx))}
                alt=""
                width={maxPx}
                height={maxPx}
                decoding="async"
                onError={event => fallBack(event, person.id)}
            />
        </span>
    )
}

export function StoryAlias({ person, className }: { person: Person; className?: string }) {
    return (
        <span className={cn('recap-alias', className)} data-recap-alias={person.id}>
            <PlayerInfo userId={person.id} alias={person.alias} presentation="name" size="lg" interactive={false} />
        </span>
    )
}
