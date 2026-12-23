import type { ReactNode } from 'react'
import { Globe } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PingCell } from '@/app/components/pages/servers/ServerCells'
import type { RegionPickerState } from '@/app/hooks/useRegionPicker'
import { freeCount, type Region, type RegionChoice } from '@/app/utils/regionPicker'
import { serverLabel } from '@/app/utils/server-utils'

export const REGION_PICKER_LINES = {
    regions: 'Pick a region',
    specific: 'Choose a specific server',
    back: 'Choose a region instead',
    servers: (region: string) => `Pick a server in ${region}`,
} as const

export interface RegionPickerProps<T extends RegionChoice> {
    picker: RegionPickerState<T>
    name: string
    showPing: boolean
    renderLine: (choice: T) => ReactNode
    renderMarks?: (choice: T) => ReactNode
    above?: ReactNode
}

const ROW = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors'

const rowClass = (checked: boolean) => cn(ROW, checked ? 'border-accent-500/50 bg-accent-500/10' : 'border-hairline/10 hover:bg-hairline/5')

const LEGEND = 'mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground'

function RegionFlag({ flag }: { flag: string | null }) {
    if (!flag) return <Globe aria-hidden className="h-4 w-6 shrink-0 text-muted-foreground" />
    return (
        <img
            src={flag}
            alt=""
            width={24}
            height={16}
            loading="lazy"
            decoding="async"
            className="h-4 w-6 shrink-0 rounded-[2px] border border-hairline/10 object-cover"
        />
    )
}

function Regions<T extends RegionChoice>({ picker, name, showPing }: RegionPickerProps<T>) {
    return (
        <fieldset className="space-y-1.5">
            <legend className={LEGEND}>{REGION_PICKER_LINES.regions}</legend>
            <div role="radiogroup" aria-label="Regions" className="space-y-1">
                {picker.regions.map((region: Region<T>) => {
                    const checked = region.key === picker.region?.key
                    return (
                        <label key={region.key} data-region={region.key} className={rowClass(checked)}>
                            <input
                                type="radio"
                                name={`${name}-region`}
                                value={region.key}
                                checked={checked}
                                onChange={() => picker.setRegion(region.key)}
                                className="size-4 shrink-0 accent-accent-500"
                            />
                            <RegionFlag flag={region.flag} />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-foreground">{region.name}</span>
                                <span className="block truncate text-xs text-muted-foreground" data-region-free>{freeCount(region.items.length)}</span>
                            </span>
                            {showPing && <PingCell server={region.best.server} />}
                        </label>
                    )
                })}
            </div>
        </fieldset>
    )
}

function Servers<T extends RegionChoice>({ picker, name, showPing, renderLine, renderMarks }: RegionPickerProps<T>) {
    const region = picker.region
    if (!region) return null
    return (
        <fieldset className="space-y-1.5">
            <legend className={LEGEND}>{REGION_PICKER_LINES.servers(region.name)}</legend>
            <div role="radiogroup" aria-label={`Free servers in ${region.name}`} className="space-y-1">
                {picker.servers.map(choice => {
                    const checked = choice.server.id === picker.server?.server.id
                    return (
                        <label key={choice.server.id} data-region-server={choice.server.id} className={rowClass(checked)}>
                            <input
                                type="radio"
                                name={`${name}-server`}
                                value={choice.server.id}
                                checked={checked}
                                onChange={() => picker.setServer(choice.server.id)}
                                className="size-4 shrink-0 accent-accent-500"
                            />
                            <span className="min-w-0 flex-1">
                                <span className="flex min-w-0 items-center gap-1.5">
                                    <span className="truncate text-sm font-semibold tabular-nums text-foreground">{serverLabel(choice.server)}</span>
                                    {renderMarks?.(choice)}
                                </span>
                                <span className="block truncate text-xs">{renderLine(choice)}</span>
                            </span>
                            {showPing && <PingCell server={choice.server} />}
                        </label>
                    )
                })}
            </div>
        </fieldset>
    )
}

export function RegionPicker<T extends RegionChoice>(props: RegionPickerProps<T>) {
    const { picker, above } = props
    const specific = picker.mode === 'server'
    const nextMode = specific ? 'region' : 'server'
    return (
        <div className="space-y-2" data-region-picker={picker.mode}>
            {above}
            {specific ? <Servers {...props} /> : <Regions {...props} />}
            <button
                type="button"
                data-region-mode={nextMode}
                disabled={picker.region === null}
                onClick={() => picker.setMode(nextMode)}
                className="flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg border border-accent-500/40 bg-accent-500/15 px-3 py-2 text-sm font-semibold text-accent-200 transition-colors hover:border-accent-500/60 hover:bg-accent-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
                {specific ? REGION_PICKER_LINES.back : REGION_PICKER_LINES.specific}
            </button>
        </div>
    )
}
