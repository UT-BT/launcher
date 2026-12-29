import type { ReactNode } from 'react'
import type { DailyMapDay, DailyMapViewer } from '@/app/utils/dailyMapApi'

export interface RatingPromptProps {
    day: DailyMapDay
    me: DailyMapViewer
    accessToken: string
    onReviewed: () => void
}

export function RatingPrompt(_props: RatingPromptProps): ReactNode {
    return null
}
