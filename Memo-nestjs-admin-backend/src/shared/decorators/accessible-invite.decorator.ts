import { SetMetadata } from '@nestjs/common';

export const ACCESSIBLE_INVITE_KEY = 'accessibleInvite';

/**
 * Ouvre aux invités une route qui n'exige aucune permission particulière.
 * Sans ce marqueur, une route « tout compte connecté » leur est refusée par le PermissionGuard.
 */
export const AccessibleInvite = () => SetMetadata(ACCESSIBLE_INVITE_KEY, true);
