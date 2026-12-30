import type { TeamLevel } from '../constants';

/** Owners and admins see the money and manage the team; managers don't. */
export const isTeamAdmin = (level: TeamLevel | null | undefined): boolean => level === 'owner' || level === 'admin';

/**
 * May `me` move someone from one level to another? `null` means outside the team.
 * Mirrors require_team_change() in SQL, which also refuses to lose the last owner.
 */
export function canChangeTeam(me: TeamLevel | null, from: TeamLevel | null, to: TeamLevel | null): boolean {
  if (me === 'owner') return true;
  if (me !== 'admin') return false;
  return from !== 'owner' && to !== 'owner' && !(from === 'admin' && to !== 'admin');
}
