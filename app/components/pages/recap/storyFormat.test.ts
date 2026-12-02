import { describe, expect, it } from 'vitest'
import {
    formatCapTime,
    formatCount,
    formatHourOfDay,
    formatHours,
    formatRecapClock,
    formatRecapDate,
    formatRecapInstant,
    formatShare,
    formatStanding,
    formatZoneLabel,
} from './storyFormat'

describe('storyFormat', () => {
    it('groups counts', () => {
        expect(formatCount(0)).toBe('0')
        expect(formatCount(1734)).toBe('1,734')
        expect(formatCount(1630442)).toBe('1,630,442')
    })

    it('shows hours with at most one decimal', () => {
        expect(formatHours(241.6)).toBe('241.6 h')
        expect(formatHours(12)).toBe('12 h')
        expect(formatHours(18432.74)).toBe('18,432.7 h')
        expect(formatHours(0)).toBe('0 h')
    })

    it('shows cap times as the rest of the launcher does', () => {
        expect(formatCapTime(83.412)).toBe('01:23.412')
        expect(formatCapTime(3725.5)).toBe('1:02:05.500')
    })

    it('shows a rank in the top ten, a percentile in the top half, and nothing below', () => {
        expect(formatStanding({ rank: 4, of: 187 })).toBe('#4 of 187')
        expect(formatStanding({ top_pct: 21 })).toBe('top 21%')
        expect(formatStanding(null)).toBeNull()
    })

    it('formats a recap date as written, whatever the viewer zone', () => {
        expect(formatRecapDate('2026-08-15')).toBe('Aug 15')
        expect(formatRecapDate('2026-08-15', { weekday: true })).toBe('Sat, Aug 15')
        expect(formatRecapDate('2026-01-01', { year: true })).toBe('Jan 1, 2026')
    })

    it('formats an instant in the recap zone', () => {
        expect(formatRecapInstant('2026-08-15T22:10:00+00:00', 'Europe/Berlin')).toBe('Aug 16')
        expect(formatRecapInstant('2026-08-15T22:10:00+00:00', 'America/Chicago')).toBe('Aug 15')
        expect(formatRecapClock('2026-08-15T22:10:00+00:00', 'Europe/Berlin')).toBe('00:10')
        expect(formatRecapClock('2026-01-02T19:41:07+00:00', 'Asia/Kolkata')).toBe('01:11')
    })

    it('falls back to UTC for a zone the runtime does not know', () => {
        expect(formatRecapClock('2026-08-15T22:10:00+00:00', 'Nowhere/Atlantis')).toBe('22:10')
    })

    it('formats hours of the day and shares', () => {
        expect(formatHourOfDay(20)).toBe('20:00')
        expect(formatHourOfDay(2)).toBe('02:00')
        expect(formatShare(0.35)).toBe('35%')
        expect(formatShare(0.004)).toBe('0%')
    })

    it('names the zone by its city', () => {
        expect(formatZoneLabel({ name: 'Europe/Berlin', source: 'saved' })).toBe('Berlin time')
        expect(formatZoneLabel({ name: 'America/Sao_Paulo', source: 'server' })).toBe('Sao Paulo time')
        expect(formatZoneLabel({ name: 'UTC', source: 'server' })).toBe('UTC')
    })
})
