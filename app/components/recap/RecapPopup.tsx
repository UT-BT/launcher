import { Gift } from 'lucide-react'
import { Modal } from '@/app/components/ui/modal'
import { Button } from '@/app/components/ui/button'
import { NavLink } from '@/app/components/navigation/NavLink'
import type { RecapStatus } from '@/app/utils/api'
import { recapEntryCopy, recapEntryTarget } from './recapEntryCopy'

interface RecapPopupProps {
    year: number
    status: RecapStatus | null
    onClose: () => void
    onOpen: () => void
}

export function RecapPopup({ year, status, onClose, onOpen }: RecapPopupProps) {
    const copy = recapEntryCopy(status, year)
    const target = recapEntryTarget(year, 'popup')

    return (
        <Modal
            isOpen
            onClose={onClose}
            title={copy.title}
            offsetSidebar
            maxWidth="28rem"
            footer={
                <div className="p-4 border-t border-border bg-muted/50 flex justify-end gap-2 shrink-0">
                    <Button variant="secondary" className="h-10" onClick={onClose}>Later</Button>
                    <NavLink
                        view={target.view}
                        params={target.params}
                        onActivate={onOpen}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-accent-500/40 bg-accent-500/15 px-4 text-sm font-medium text-accent-200 transition-colors hover:border-accent-500/60 hover:bg-accent-500/25"
                    >
                        {copy.open}
                    </NavLink>
                </div>
            }
        >
            <div data-recap-popup="" className="flex items-start gap-3 text-sm text-muted-foreground">
                <Gift aria-hidden className="mt-0.5 size-5 shrink-0 text-accent-300" />
                <p className="leading-5">{copy.line}</p>
            </div>
        </Modal>
    )
}
