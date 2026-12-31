const GROUPS = ['rush', 'cap-it-all', 'activity']

export function ProgressPlaceholder() {
    return (
        <div className="@container flex flex-1 flex-col">
            <div className="grid flex-1 auto-rows-fr gap-2">
                {GROUPS.map(group => (
                    <div key={group} className="min-h-26 animate-pulse rounded-xl bg-hairline/5 motion-reduce:animate-none @md:min-h-16" />
                ))}
            </div>
        </div>
    )
}
