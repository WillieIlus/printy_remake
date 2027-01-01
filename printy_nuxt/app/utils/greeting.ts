/**
 * Friendly time-of-day greetings for the dashboard chrome.
 *
 * Kenyan-flavoured: standard Swahili greetings through the day, with a
 * playful nod for the late-night hours ("bingwa wa usiku" — night champion)
 * for buyers and managers getting work done after dark.
 */
export function timeGreeting(hour: number): string {
  const h = Math.floor(hour)
  if (h >= 5 && h < 12) return 'Habari ya asubuhi'
  if (h >= 12 && h < 17) return 'Habari ya mchana'
  if (h >= 17 && h < 22) return 'Habari ya jioni'
  return 'Bingwa wa usiku'
}

/** Short, faded workspace title shown under the greeting. */
export function shortRoleTitle(role: string | null | undefined): string {
  switch (role) {
    case 'buyer':
      return 'Buyer'
    case 'manager':
      return 'Print manager'
    case 'printer':
      return 'Print partner'
    case 'admin':
      return 'Printy admin'
    default:
      return 'Welcome'
  }
}
