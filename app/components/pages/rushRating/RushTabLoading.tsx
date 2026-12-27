import { Spinner } from '@/app/components/ui/spinner'

export function RushTabLoading({ label }: { label: string }) {
    return (
        <div role="status" aria-label={label} className="flex items-center justify-center py-24 text-muted-foreground">
            <Spinner className="size-6" />
        </div>
    )
}
