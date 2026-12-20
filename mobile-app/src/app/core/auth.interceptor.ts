import type { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

import { API } from './api';
import { AuthService } from './auth.service';

const PUBLIC_AUTH_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/register-business', '/auth/refresh', '/auth/logout'];

function withToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}

/**
 * Adds the access token to API calls. When the token has expired (401), refreshes it once
 * and retries; if that fails the user is sent back to the login screen.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const isApi = req.url.startsWith(API);
  const isPublicAuth = PUBLIC_AUTH_ENDPOINTS.some((p) => req.url.startsWith(`${API}${p}`));
  if (!isApi || isPublicAuth || !auth.accessToken) return next(req);

  return next(withToken(req, auth.accessToken)).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) return throwError(() => error);
      return auth.refresh().pipe(
        catchError((refreshError) => {
          auth.clear();
          void router.navigateByUrl('/login', { replaceUrl: true });
          return throwError(() => refreshError);
        }),
        switchMap((r) => next(withToken(req, r.accessToken))),
      );
    }),
  );
};
