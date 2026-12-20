import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type UrlTree } from '@angular/router';
import type { Observable } from 'rxjs';

import { API } from './api';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { approvedCustomerGuard, guestGuard, roleGuard } from './guards';
import type { AuthResponse, User } from './models';

const customer: User = { id: 1, name: 'Cara', email: 'cara@example.com', role: 'Customer', approvalStatus: 'Approved' };

function authResponse(token: string, user: User = customer): AuthResponse {
  return { accessToken: token, refreshToken: `refresh-${token}`, accessTokenExpiresAt: '', user };
}

describe('Auth', () => {
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => http.verify());

  function signIn(token = 'a1', user: User = customer): void {
    auth.login(user.email, 'pw').subscribe();
    http.expectOne(`${API}/auth/login`).flush(authResponse(token, user));
  }

  it('stores the session after login', () => {
    signIn();
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.user()?.role).toBe('Customer');
    expect(localStorage.getItem('clothingstore.session')).toContain('a1');
  });

  it('adds the bearer token to API requests', () => {
    signIn('token-123');
    TestBed.inject(HttpClient).get(`${API}/orders`).subscribe();
    const req = http.expectOne(`${API}/orders`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-123');
    req.flush([]);
  });

  it('refreshes an expired token once and retries the request', () => {
    signIn('old');
    let result: unknown;
    TestBed.inject(HttpClient)
      .get(`${API}/orders`)
      .subscribe((r) => (result = r));

    http.expectOne(`${API}/orders`).flush(null, { status: 401, statusText: 'Unauthorized' });
    const refresh = http.expectOne(`${API}/auth/refresh`);
    expect(refresh.request.body).toEqual({ refreshToken: 'refresh-old' });
    refresh.flush(authResponse('new'));

    const retry = http.expectOne(`${API}/orders`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
    retry.flush(['ok']);
    expect(result).toEqual(['ok']);
  });

  it('clears the session when the refresh token is rejected', () => {
    signIn('old');
    TestBed.inject(HttpClient)
      .get(`${API}/orders`)
      .subscribe({ error: () => undefined });
    http.expectOne(`${API}/orders`).flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(`${API}/auth/refresh`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('sends users with the wrong role to their own home screen', () => {
    signIn();
    const router = TestBed.inject(Router);
    const result = TestBed.runInInjectionContext(() => roleGuard('BusinessAdmin')({} as never, {} as never)) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/customer');
    const allowed = TestBed.runInInjectionContext(() => roleGuard('Customer')({} as never, {} as never));
    expect(allowed).toBe(true);
  });

  it('sends customers who are not approved yet to the waiting screen', () => {
    signIn('t', { ...customer, approvalStatus: 'Pending' });
    let result: unknown;
    const guard = TestBed.runInInjectionContext(() =>
      approvedCustomerGuard({} as never, {} as never),
    ) as Observable<unknown>;
    guard.subscribe((r) => (result = r));
    http.expectOne(`${API}/auth/me`).flush({ ...customer, approvalStatus: 'Pending' });
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/waiting');

    guard.subscribe((r) => (result = r));
    http.expectOne(`${API}/auth/me`).flush({ ...customer, approvalStatus: 'Approved' });
    expect(result).toBe(true);
  });

  it('signs in with a username', () => {
    auth.login('bhagya', 'pw').subscribe();
    const req = http.expectOne(`${API}/auth/login`);
    expect(req.request.body).toEqual({ login: 'bhagya', password: 'pw' });
    req.flush(authResponse('a1', { ...customer, role: 'BusinessAdmin' }));
  });

  it('keeps signed-in users away from the login page', () => {
    expect(TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never))).toBe(true);
    signIn('t', { ...customer, role: 'BusinessAdmin' });
    const result = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never)) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/admin');
  });
});
