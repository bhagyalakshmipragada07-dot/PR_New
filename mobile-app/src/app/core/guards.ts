import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { homeUrl } from './api';
import { AuthService } from './auth.service';
import type { UserRole } from './models';

/** Only for signed-out users (login/register). Signed-in users go to their dashboard. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? inject(Router).parseUrl(homeUrl(auth.user()?.role)) : true;
};

/** Requires a signed-in user with the given role; other roles are sent to their own dashboard. */
export function roleGuard(role: UserRole): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.user();
    if (!user) return router.parseUrl('/login');
    return user.role === role ? true : router.parseUrl(homeUrl(user.role));
  };
}

/** Business Admin screens need an approved business; otherwise show the pending/status screen. */
export const activeBusinessGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.reloadUser().pipe(
    map((user) => (user.businessStatus === 'Active' ? true : router.parseUrl('/admin/status'))),
    catchError(() => of(auth.user()?.businessStatus === 'Active' ? true : router.parseUrl('/admin/status'))),
  );
};
