import type { ReactNode } from 'react'
import { CalendarX } from 'lucide-react'
import type { NavParams } from '@/app/components/navigation/NavigationContext'
import { PlaceLink } from './PlaceLink'

export function MissingPlace({ children, linkText, linkParams }: { children: ReactNode; linkText: string; linkParams: NavParams }) {
    return (
        <div role="alert" className="flex flex-col items-center justify-center gap-3 py-24 text-center">
            <CalendarX className="size-10 text-muted-foreground/30" aria-hidden />
            <p className="font-medium text-muted-foreground">{children}</p>
            <PlaceLink
                params={linkParams}
                className="inline-flex h-9 touch:h-11 items-center rounded-md border border-hairline/10 bg-card/50 px-4 text-sm font-medium text-foreground transition-colors hover:border-hairline/20 cursor-pointer"
            >
                {linkText}
            </PlaceLink>
        </div>
    )
}
