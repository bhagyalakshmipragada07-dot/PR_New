import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { homeUrl } from './api';
import { AuthService } from './auth.service';
import type { UserRole } from './models';

/** Only for signed-out users (login/register). Signed-in users go to their home screen. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? inject(Router).parseUrl(homeUrl(auth.user()?.role)) : true;
};

/** Requires a signed-in user with the given role; other roles are sent to their own home screen. */
export function roleGuard(role: UserRole): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.user();
    if (!user) return router.parseUrl('/login');
    return user.role === role ? true : router.parseUrl(homeUrl(user.role));
  };
}

/** Customers see the shop only after the store admin approves them; until then they see a waiting screen. */
export const approvedCustomerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const decide = (approved: boolean) => (approved ? true : router.parseUrl('/waiting'));
  return auth.reloadUser().pipe(
    map((user) => decide(user.approvalStatus === 'Approved')),
    catchError(() => of(decide(auth.user()?.approvalStatus === 'Approved'))),
  );
};
