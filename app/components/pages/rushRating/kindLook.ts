import { Crown, TrendingUp, Trophy, type LucideIcon } from 'lucide-react'
import type { RushKind } from '@/app/utils/api'
import './kindLook.css'

export interface KindLook {
    icon: LucideIcon
    text: string
    badge: string
    border: string
    wash: string
    bar: string
}

export const KIND_LOOKS: Record<RushKind, KindLook> = {
    month: {
        icon: Crown,
        text: 'text-yellow-300',
        badge: 'bg-yellow-500/15 text-yellow-300',
        border: 'border-yellow-500/30',
        wash: 'rush-tone-month',
        bar: 'bg-yellow-400',
    },
    rising: {
        icon: TrendingUp,
        text: 'text-emerald-300',
        badge: 'bg-emerald-500/15 text-emerald-300',
        border: 'border-emerald-500/25',
        wash: 'rush-tone-rising',
        bar: 'bg-emerald-400',
    },
    year: {
        icon: Trophy,
        text: 'text-red-300',
        badge: 'bg-red-500/15 text-red-300',
        border: 'border-red-500/25',
        wash: 'rush-tone-year',
        bar: 'bg-red-400',
    },
}

export interface PlaceLook {
    text: string
    border: string
    wash: string
    ring: string
}

export const PLACE_LOOKS: Record<number, PlaceLook> = {
    1: {
        text: 'text-yellow-300',
        border: 'border-yellow-500/40',
        wash: 'rush-tone-gold',
        ring: 'rush-ring-gold',
    },
    2: {
        text: 'text-slate-200',
        border: 'border-slate-300/20',
        wash: 'rush-tone-silver',
        ring: 'rush-ring-silver',
    },
    3: {
        text: 'text-amber-500',
        border: 'border-amber-600/30',
        wash: 'rush-tone-bronze',
        ring: 'rush-ring-bronze',
    },
}
