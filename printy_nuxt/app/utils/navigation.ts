import type { Role } from '~/types'

export interface NavItem {
  label: string
  to: string
  icon: string
  badge?: number
  exact?: boolean
}

/**
 * Role-aware navigation. Mirrors the sidebars in the supplied SVG screens:
 * buyer (Overview / My Job Tickets / Messages / Notifications / Settings),
 * manager (Overview / Job Tickets / Clients / Earnings / Messages / Settings),
 * printer (Overview / Job Tickets / My Shop / Earnings / Messages / Settings),
 * admin (Operations desk / Users / Managers / Printers / Job Tickets /
 * Payments / Disputes / Messages).
 */
export function navForRole(role: Role | null | undefined): NavItem[] {
  switch (role) {
    case 'buyer':
      return [
        { label: 'Overview', to: '/buyer', icon: '◉', exact: true },
        { label: 'My Job Tickets', to: '/buyer/jobs', icon: '▤' },
        { label: 'Messages', to: '/buyer/messages', icon: '✉', badge: 0 },
        { label: 'Notifications', to: '/buyer/notifications', icon: '◔' },
        { label: 'Settings', to: '/settings', icon: '⚙' },
      ]
    case 'manager':
      return [
        { label: 'Overview', to: '/manager', icon: '◉', exact: true },
        { label: 'Job Tickets', to: '/manager/jobs', icon: '▤' },
        { label: 'Clients', to: '/manager/clients', icon: '◈' },
        { label: 'Earnings', to: '/manager/earnings', icon: '▦' },
        { label: 'Messages', to: '/manager/messages', icon: '✉', badge: 0 },
        { label: 'Settings', to: '/settings', icon: '⚙' },
      ]
    case 'printer':
      return [
        { label: 'Overview', to: '/printer', icon: '◉', exact: true },
        { label: 'Job Tickets', to: '/printer/jobs', icon: '▤' },
        { label: 'My Shop', to: '/printer/shop', icon: '⌂' },
        { label: 'Earnings', to: '/printer/earnings', icon: '▦' },
        { label: 'Messages', to: '/printer/messages', icon: '✉', badge: 0 },
        { label: 'Settings', to: '/settings', icon: '⚙' },
      ]
    case 'admin':
      return [
        { label: 'Operations desk', to: '/admin', icon: '◉', exact: true },
        { label: 'Users', to: '/admin/users', icon: '◈' },
        { label: 'Managers', to: '/admin/managers', icon: '▣' },
        { label: 'Printers', to: '/admin/printers', icon: '⌂' },
        { label: 'Job Tickets', to: '/admin/tickets', icon: '▤' },
        { label: 'Payments', to: '/admin/payments', icon: '▦' },
        { label: 'Disputes', to: '/admin/disputes', icon: '◇' },
        { label: 'Messages', to: '/admin/messages', icon: '✉', badge: 0 },
      ]
    default:
      return []
  }
}

export function roleLabel(role: Role | null | undefined): string {
  switch (role) {
    case 'buyer':
      return 'Client'
    case 'manager':
      return 'Print manager'
    case 'printer':
      return 'Print partner'
    case 'admin':
      return 'Administrator'
    default:
      return 'Guest'
  }
}
