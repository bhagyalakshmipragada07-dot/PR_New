import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Observable } from 'rxjs';
import { finalize, map, shareReplay, tap } from 'rxjs';

import { API, homeUrl } from './api';
import type { AuthResponse, User } from './models';

interface Session {
  accessToken: string;
  refreshToken: string;
  user: User;
}

const STORAGE_KEY = 'multimart.session';

export interface RegisterRequest {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

export interface RegisterBusinessRequest extends RegisterRequest {
  businessName: string;
  description?: string;
  businessCategoryId?: number | null;
  businessPhone?: string;
  businessAddress?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly session = signal<Session | null>(AuthService.load());
  private refreshInFlight: Observable<AuthResponse> | null = null;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);

  get accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  login(email: string, password: string): Observable<User> {
    return this.http.post<AuthResponse>(`${API}/auth/login`, { email, password }).pipe(
      tap((r) => this.save(r)),
      map((r) => r.user),
    );
  }

  register(req: RegisterRequest): Observable<User> {
    return this.http.post<AuthResponse>(`${API}/auth/register`, req).pipe(
      tap((r) => this.save(r)),
      map((r) => r.user),
    );
  }

  registerBusiness(req: RegisterBusinessRequest): Observable<User> {
    return this.http.post<AuthResponse>(`${API}/auth/register-business`, req).pipe(
      tap((r) => this.save(r)),
      map((r) => r.user),
    );
  }

  /** Exchanges the refresh token for a new token pair. Concurrent callers share one request. */
  refresh(): Observable<AuthResponse> {
    const refreshToken = this.session()?.refreshToken;
    if (!refreshToken) throw new Error('No session to refresh.');
    this.refreshInFlight ??= this.http.post<AuthResponse>(`${API}/auth/refresh`, { refreshToken }).pipe(
      tap((r) => this.save(r)),
      finalize(() => (this.refreshInFlight = null)),
      shareReplay(1),
    );
    return this.refreshInFlight;
  }

  /** Re-reads the profile (e.g. to see whether a pending business was approved). */
  reloadUser(): Observable<User> {
    return this.http.get<User>(`${API}/auth/me`).pipe(tap((user) => this.updateUser(user)));
  }

  updateProfile(name: string, phone: string | null): Observable<User> {
    return this.http.put<User>(`${API}/auth/me`, { name, phone }).pipe(tap((user) => this.updateUser(user)));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.post<void>(`${API}/auth/change-password`, { currentPassword, newPassword });
  }

  logout(): void {
    const refreshToken = this.session()?.refreshToken;
    if (refreshToken) this.http.post(`${API}/auth/logout`, { refreshToken }).subscribe({ error: () => undefined });
    this.clear();
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  /** Ends the local session without calling the API (used when the session is no longer valid). */
  clear(): void {
    this.session.set(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  goHome(): Promise<boolean> {
    return this.router.navigateByUrl(homeUrl(this.user()?.role), { replaceUrl: true });
  }

  private updateUser(user: User): void {
    const current = this.session();
    if (current) this.persist({ ...current, user });
  }

  private save(r: AuthResponse): void {
    this.persist({ accessToken: r.accessToken, refreshToken: r.refreshToken, user: r.user });
  }

  private persist(session: Session): void {
    this.session.set(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  private static load(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  }
}
