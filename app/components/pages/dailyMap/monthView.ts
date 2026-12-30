export const FIRST_MONTH = '2026-12'

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

export interface MonthStep {
    month: string | undefined
}

export function isMonth(month: string): boolean {
    return MONTH.test(month) && month >= FIRST_MONTH
}

function movedMonth(month: string, by: number): string {
    const [year, number] = month.split('-').map(Number)
    return new Date(Date.UTC(year, number - 1 + by)).toISOString().slice(0, 7)
}

export function monthSteps(month: string, running: string | null): { earlier: MonthStep | null; later: MonthStep | null } {
    const later = movedMonth(month, 1)
    return {
        earlier: month > FIRST_MONTH ? { month: movedMonth(month, -1) } : null,
        later: running && month < running ? { month: later === running ? undefined : later } : null,
    }
}
