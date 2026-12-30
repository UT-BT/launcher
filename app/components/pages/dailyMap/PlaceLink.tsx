import type { ReactNode } from 'react'
import { useNavigation, type NavParams } from '@/app/components/navigation/NavigationContext'
import { NavLink } from '@/app/components/navigation/NavLink'

interface PlaceLinkProps {
    params: NavParams
    current?: boolean
    disabled?: boolean
    className?: string
    ariaLabel?: string
    children: ReactNode
}

export function PlaceLink({ params, current = false, disabled, className, ariaLabel, children }: PlaceLinkProps) {
    const { navigate } = useNavigation()
    return (
        <NavLink
            view="map-of-the-day"
            params={params}
            onActivate={() => navigate('map-of-the-day', params)}
            ariaCurrent={current ? 'page' : undefined}
            disabled={disabled}
            className={className}
            ariaLabel={ariaLabel}
        >
            {children}
        </NavLink>
    )
}
