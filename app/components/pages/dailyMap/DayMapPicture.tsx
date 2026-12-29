import { Map as MapIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MapThumbnail, type MapThumbnailSize } from '@/app/components/shared/MapThumbnail'
import type { DailyMapInfo } from '@/app/utils/dailyMapApi'

interface DayMapPictureProps {
    map: DailyMapInfo
    size: MapThumbnailSize
    className?: string
}

export function DayMapPicture({ map, size, className }: DayMapPictureProps) {
    if (map.has_screenshot) return <MapThumbnail mapName={map.name} alt="" size={size} priority={size === 'hero'} className={className} />
    return (
        <div aria-hidden className={cn('grid shrink-0 place-items-center rounded border border-hairline/10 bg-muted/20 text-muted-foreground', className)}>
            <MapIcon className="size-6" />
        </div>
    )
}
