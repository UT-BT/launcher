import { useState, type ReactNode } from 'react'
import {
    SCREENSHOT_SIZE_PX,
    nextScreenshotStage,
    screenshotUrlFor,
    type MapThumbnailSize,
    type ScreenshotStage,
} from '@/app/utils/mapScreenshots'
import { cn } from '@/lib/utils'
import { mapInitials, type MapLabel } from './recordsMapName'
import './recordsShot.css'

export function MapShot({ map, size, className, children }: {
    map: string
    size: Exclude<MapThumbnailSize, 'thumb'>
    className?: string
    children?: ReactNode
}) {
    const [shot, setShot] = useState<{ map: string; stage: ScreenshotStage }>({ map, stage: 'derived' })
    const stage = shot.map === map ? shot.stage : 'derived'
    const missing = stage === 'default'
    return (
        <span className={cn('records-shot', className)} data-missing={missing ? '' : undefined} data-initials={mapInitials(map)}>
            {!missing && (
                <img
                    src={screenshotUrlFor(stage, map, size)}
                    alt=""
                    width={SCREENSHOT_SIZE_PX[size]}
                    height={SCREENSHOT_SIZE_PX[size]}
                    decoding="async"
                    onError={() => setShot({ map, stage: nextScreenshotStage(stage) })}
                />
            )}
            {children}
        </span>
    )
}

export function MapName({ label, className }: { label: MapLabel; className?: string }) {
    return (
        <span className={cn('records-mapname', className)} title={label.map}>
            {label.prefix && <span className="records-mapname-prefix">{label.prefix}</span>}
            <span className="records-mapname-name">{label.name}</span>
        </span>
    )
}
