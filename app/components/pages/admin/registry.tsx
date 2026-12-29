import { LayoutDashboard, Tag, UserCog, Flag, Map as MapIcon, Package, ShieldAlert, ScrollText, Newspaper, Swords, Trophy, ShieldCheck, Activity, Server, Radio, FileUp, ServerCog, Star, CalendarDays } from 'lucide-react'
import { lazy } from 'react'
import { ADMIN_DASHBOARD_ROLES, ADMIN_ONLY_ROLES } from '@/app/utils/roles'
import type { AdminSection, AdminGroup, AdminSectionId, AdminOwnerPage } from './types'

const OverviewSection = lazy(() => import('./sections/OverviewSection').then((m) => ({ default: m.OverviewSection })))
const TitleManagementSection = lazy(() => import('./sections/TitleManagementSection').then((m) => ({ default: m.TitleManagementSection })))
const UserManagementSection = lazy(() => import('./sections/UserManagementSection').then((m) => ({ default: m.UserManagementSection })))
const NewsManagementSection = lazy(() => import('./sections/NewsManagementSection').then((m) => ({ default: m.NewsManagementSection })))
const CapsManagementSection = lazy(() => import('./sections/CapsManagementSection').then((m) => ({ default: m.CapsManagementSection })))
const MapsManagementSection = lazy(() => import('./sections/MapsManagementSection').then((m) => ({ default: m.MapsManagementSection })))
const PatchesManagementSection = lazy(() => import('./sections/PatchesManagementSection').then((m) => ({ default: m.PatchesManagementSection })))
const AntiCheatSection = lazy(() => import('./sections/AntiCheatSection').then((m) => ({ default: m.AntiCheatSection })))
const AuditLogsSection = lazy(() => import('./sections/AuditLogsSection').then((m) => ({ default: m.AuditLogsSection })))
const EventsManagementSection = lazy(() => import('./sections/EventsManagementSection').then((m) => ({ default: m.EventsManagementSection })))
const FormatsManagementSection = lazy(() => import('./sections/FormatsManagementSection').then((m) => ({ default: m.FormatsManagementSection })))
const RoleManagementSection = lazy(() => import('./sections/RoleManagementSection').then((m) => ({ default: m.RoleManagementSection })))
const UsageHealthSection = lazy(() => import('./sections/UsageHealthSection').then((m) => ({ default: m.UsageHealthSection })))
const HostsManagementSection = lazy(() => import('./sections/HostsManagementSection').then((m) => ({ default: m.HostsManagementSection })))
const StreamersSection = lazy(() => import('./sections/StreamersSection').then((m) => ({ default: m.StreamersSection })))
const MapUploadsSection = lazy(() => import('./sections/mapUploads/MapUploadsSection').then((m) => ({ default: m.MapUploadsSection })))
const ServerOperationsSection = lazy(() => import('./sections/ServerOperationsSection').then((m) => ({ default: m.ServerOperationsSection })))
const FeaturedTagsSection = lazy(() => import('./sections/FeaturedTagsSection').then((m) => ({ default: m.FeaturedTagsSection })))
const DailyMapSection = lazy(() => import('./sections/DailyMapSection').then((m) => ({ default: m.DailyMapSection })))

export const ADMIN_GROUPS: AdminGroup[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'community', title: 'Community' },
  { id: 'events', title: 'Events' },
  { id: 'game-content', title: 'Game Content' },
  { id: 'integrity', title: 'Integrity' },
  { id: 'infrastructure', title: 'Infrastructure' },
  { id: 'system', title: 'System' },
]

export const ADMIN_SECTIONS: AdminSection[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'overview', roles: ADMIN_DASHBOARD_ROLES, Component: OverviewSection },
  { id: 'usage-health', label: 'Usage & Health', icon: Activity, group: 'overview', roles: ADMIN_DASHBOARD_ROLES, Component: UsageHealthSection },
  { id: 'user-management', label: 'User Management', icon: UserCog, group: 'community', roles: ADMIN_DASHBOARD_ROLES, Component: UserManagementSection },
  { id: 'title-management', label: 'Title Management', icon: Tag, group: 'community', roles: ADMIN_DASHBOARD_ROLES, Component: TitleManagementSection },
  { id: 'news-management', label: 'News', icon: Newspaper, group: 'community', roles: ADMIN_DASHBOARD_ROLES, Component: NewsManagementSection },
  { id: 'events-management', label: 'Events', icon: Swords, group: 'events', roles: ADMIN_DASHBOARD_ROLES, Component: EventsManagementSection },
  { id: 'formats-management', label: 'Tournament Formats', icon: Trophy, group: 'events', roles: ADMIN_DASHBOARD_ROLES, Component: FormatsManagementSection },
  { id: 'streamers', label: 'Streamers', icon: Radio, group: 'events', roles: ADMIN_DASHBOARD_ROLES, Component: StreamersSection },
  { id: 'caps-management', label: 'Caps Management', icon: Flag, group: 'game-content', roles: ADMIN_DASHBOARD_ROLES, Component: CapsManagementSection },
  { id: 'maps-management', label: 'Maps Management', icon: MapIcon, group: 'game-content', roles: ADMIN_DASHBOARD_ROLES, Component: MapsManagementSection },
  { id: 'map-uploads', label: 'Map Uploads', icon: FileUp, group: 'game-content', roles: ADMIN_DASHBOARD_ROLES, Component: MapUploadsSection },
  { id: 'featured-tags', label: 'Featured Tags', icon: Star, group: 'game-content', roles: ADMIN_DASHBOARD_ROLES, Component: FeaturedTagsSection },
  { id: 'daily-map', label: 'Map of the Day', icon: CalendarDays, group: 'game-content', roles: ADMIN_DASHBOARD_ROLES, Component: DailyMapSection },
  { id: 'patches-management', label: 'Patch Releases', icon: Package, group: 'system', roles: ADMIN_ONLY_ROLES, Component: PatchesManagementSection },
  { id: 'anti-cheat', label: 'Anti-Cheat', icon: ShieldAlert, group: 'integrity', roles: ADMIN_DASHBOARD_ROLES, Component: AntiCheatSection },
  { id: 'audit-logs', label: 'Audit Logs', icon: ScrollText, group: 'system', roles: ADMIN_DASHBOARD_ROLES, Component: AuditLogsSection },
  { id: 'role-management', label: 'Staff Roles', icon: ShieldCheck, group: 'system', roles: ADMIN_ONLY_ROLES, Component: RoleManagementSection },
  { id: 'server-operations', label: 'Server Operations', icon: ServerCog, group: 'infrastructure', roles: ADMIN_DASHBOARD_ROLES, Component: ServerOperationsSection },
  { id: 'hosts-management', label: 'Game Hosts', icon: Server, group: 'infrastructure', roles: ADMIN_ONLY_ROLES, Component: HostsManagementSection },
]

const RecapAdminPage = lazy(() => import('./recap/RecapAdminPage').then((m) => ({ default: m.RecapAdminPage })))

export const ADMIN_OWNER_PAGES: AdminOwnerPage[] = [
  { id: 'recap', allowed: (status) => status?.owner === true, Component: RecapAdminPage },
]

export function findOwnerPage(id?: string): AdminOwnerPage | undefined {
  return ADMIN_OWNER_PAGES.find((page) => page.id === id)
}

export function visibleSections(utbtRole?: number): AdminSection[] {
  return ADMIN_SECTIONS.filter((s) => s.roles.includes(utbtRole ?? 0))
}

export function findSection(id: AdminSectionId): AdminSection | undefined {
  return ADMIN_SECTIONS.find((s) => s.id === id)
}

export function firstVisibleSection(utbtRole?: number): AdminSection | undefined {
  return visibleSections(utbtRole)[0]
}
