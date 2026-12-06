import {
  Bell,
  Building2,
  ClipboardCheck,
  FolderOpen,
  LayoutDashboard,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { UserRole } from '../../shared/types'

export const NAV_ITEMS: Record<
  UserRole,
  Array<{ label: string; icon: LucideIcon }>
> = {
  SUPER_ADMIN: [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Organizations', icon: Building2 },
    { label: 'Users', icon: Users },
    { label: 'Budget', icon: ClipboardCheck },
    { label: 'Notifications', icon: Bell },
    { label: 'Activity log', icon: ClipboardCheck },
    { label: 'Settings', icon: Settings },
  ],
  ORGANIZATION_ADMIN: [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Projects', icon: Building2 },
    { label: 'Teams', icon: Users },
    { label: 'Contractors', icon: Users },
    { label: 'Inventory', icon: FolderOpen },
    { label: 'Budget', icon: ClipboardCheck },
    { label: 'Reports', icon: ClipboardCheck },
    { label: 'Documents', icon: FolderOpen },
    { label: 'Notifications', icon: Bell },
    { label: 'Activity log', icon: ClipboardCheck },
  ],
  SUB_ORGANIZATION_ADMIN: [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Projects', icon: Building2 },
    { label: 'Teams', icon: Users },
    { label: 'Contractors', icon: Users },
    { label: 'Inventory', icon: FolderOpen },
    { label: 'Budget', icon: ClipboardCheck },
    { label: 'Reports', icon: ClipboardCheck },
    { label: 'Documents', icon: FolderOpen },
    { label: 'Notifications', icon: Bell },
    { label: 'Activity log', icon: ClipboardCheck },
  ],
  PROJECT_MANAGER: [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Projects', icon: Building2 },
    { label: 'Tasks', icon: ClipboardCheck },
    { label: 'Contractors', icon: Users },
    { label: 'Inventory', icon: FolderOpen },
    { label: 'Budget', icon: ClipboardCheck },
    { label: 'Reports', icon: FolderOpen },
    { label: 'Documents', icon: FolderOpen },
    { label: 'Notifications', icon: Bell },
    { label: 'Activity log', icon: ClipboardCheck },
  ],
  SITE_ENGINEER: [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Sites', icon: Building2 },
    { label: 'Tasks', icon: ClipboardCheck },
    { label: 'Documents', icon: FolderOpen },
    { label: 'Inventory', icon: FolderOpen },
    { label: 'Notifications', icon: Bell },
  ],
  CONTRACTOR: [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Tasks', icon: ClipboardCheck },
    { label: 'Documents', icon: FolderOpen },
    { label: 'Contractors', icon: Users },
    { label: 'Notifications', icon: Bell },
  ],
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  ORGANIZATION_ADMIN: 'Organization Admin',
  SUB_ORGANIZATION_ADMIN: 'Sub Organization Admin',
  PROJECT_MANAGER: 'Project Manager',
  SITE_ENGINEER: 'Site Engineer',
  CONTRACTOR: 'Contractor',
}
