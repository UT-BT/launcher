import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { RecapStatus, UserProfile } from '@/app/utils/api'

export type Tone = 'accent' | 'emerald' | 'red' | 'amber'

export type AdminGroupId = 'overview' | 'community' | 'events' | 'game-content' | 'integrity' | 'infrastructure' | 'system'

export type AdminSectionId =
  | 'overview'
  | 'usage-health'
  | 'title-management'
  | 'user-management'
  | 'news-management'
  | 'events-management'
  | 'formats-management'
  | 'streamers'
  | 'caps-management'
  | 'maps-management'
  | 'map-uploads'
  | 'featured-tags'
  | 'daily-map'
  | 'patches-management'
  | 'anti-cheat'
  | 'audit-logs'
  | 'role-management'
  | 'server-operations'
  | 'hosts-management'

export interface AdminSectionProps {
  userProfile?: UserProfile
  onNavigate?: (section: AdminSectionId) => void
  onMapSelect?: (mapName: string) => void
}

export interface AdminSection {
  id: AdminSectionId
  label: string
  icon: LucideIcon
  group: AdminGroupId
  roles: number[]
  Component: ComponentType<AdminSectionProps>
}

export type AdminOwnerPageId = 'recap'

export interface AdminOwnerPageProps {
  userProfile?: UserProfile
}

export interface AdminOwnerPage {
  id: AdminOwnerPageId
  allowed: (status: RecapStatus | null) => boolean
  Component: ComponentType<AdminOwnerPageProps>
}

export interface AdminGroup {
  id: AdminGroupId
  title: string
}

export interface AdminPageState {
  activeSection: AdminSectionId
}

export const DEFAULT_ADMIN_STATE: AdminPageState = { activeSection: 'overview' }
