export interface NavItem {
  label: string
  to: string
  /** Key into `components/ui/AppIcon.vue` (lucide-vue-next, the live set). */
  icon: string
  badge?: number
  exact?: boolean
}

export type RoleKey = 'buyer' | 'manager' | 'printer' | 'admin'

/**
 * Role navigation contract, matching the workspace sidebars.
 * Icons are lucide keys — the live site's icon language.
 */
export function navForRole(role: string | null): NavItem[] {
  switch (role) {
    case 'manager':
      return [
        { label: 'Overview', to: '/manager', icon: 'dashboard', exact: true },
        { label: 'Job Tickets', to: '/manager/jobs', icon: 'tickets' },
        { label: 'Clients', to: '/manager/clients', icon: 'clients' },
        { label: 'Earnings', to: '/manager/earnings', icon: 'earnings' },
        { label: 'Messages', to: '/manager/messages', icon: 'messages', badge: 0 },
        { label: 'Settings', to: '/settings', icon: 'settings' },
      ]
    case 'printer':
      return [
        { label: 'Overview', to: '/printer', icon: 'dashboard', exact: true },
        { label: 'Job Tickets', to: '/printer/jobs', icon: 'tickets' },
        { label: 'My Shop', to: '/printer/shop', icon: 'shop' },
        { label: 'Earnings', to: '/printer/earnings', icon: 'earnings' },
        { label: 'Messages', to: '/printer/messages', icon: 'messages', badge: 0 },
        { label: 'Settings', to: '/settings', icon: 'settings' },
      ]
    case 'admin':
      return [
        { label: 'Operations desk', to: '/admin', icon: 'dashboard', exact: true },
        { label: 'Users', to: '/admin/users', icon: 'users' },
        { label: 'Managers', to: '/admin/managers', icon: 'managers' },
        { label: 'Printers', to: '/admin/printers', icon: 'printers' },
        { label: 'Job Tickets', to: '/admin/tickets', icon: 'tickets' },
        { label: 'Payments', to: '/admin/payments', icon: 'payments' },
        { label: 'Disputes', to: '/admin/disputes', icon: 'disputes' },
        { label: 'Messages', to: '/admin/messages', icon: 'messages', badge: 0 },
      ]
    case 'buyer':
    default:
      return [
        { label: 'Overview', to: '/buyer', icon: 'dashboard', exact: true },
        { label: 'My Job Tickets', to: '/buyer/jobs', icon: 'tickets' },
        { label: 'Messages', to: '/buyer/messages', icon: 'messages', badge: 0 },
        { label: 'Notifications', to: '/buyer/notifications', icon: 'notifications' },
        { label: 'Settings', to: '/settings', icon: 'settings' },
      ]
  }
}

export function roleLabel(role: string | null): string {
  switch (role) {
    case 'buyer':
      return 'Buyer workspace'
    case 'manager':
      return 'Print manager workspace'
    case 'printer':
      return 'Production workspace'
    case 'admin':
      return 'Printy operations'
    default:
      return 'Workspace'
  }
}

/** Route root for a role — used after sign-in and by the role guard. */
export function roleHome(role: string | null): string {
  switch (role) {
    case 'manager':
      return '/manager'
    case 'printer':
      return '/printer'
    case 'admin':
      return '/admin'
    default:
      return '/buyer'
  }
}
