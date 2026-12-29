import type { ReactNode } from 'react'
import type { DailyMapDay } from '@/app/utils/dailyMapApi'
import type { UserProfile } from '@/app/utils/api'

export interface PlayButtonProps {
    day: DailyMapDay
    userProfile: UserProfile | undefined
}

export function PlayButton(_props: PlayButtonProps): ReactNode {
    return null
}
