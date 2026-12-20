import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { API, normalizeServer, saveServer } from '../core/api';
import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import { StoreService } from '../core/store.service';
import { UiService } from '../core/ui.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, ...IONIC],
  template: `
    <ion-content class="auth-page">
      <div class="auth-layout">
        <div class="auth-hero">
          <div class="logo"><ion-icon name="shirt-outline"></ion-icon></div>
          <h1>{{ store.name() }}</h1>
          @if (store.description()) {
            <p>{{ store.description() }}</p>
          }
          <div class="hero-perks">
            <span><ion-icon name="shirt-outline"></ion-icon> Latest styles</span>
            <span><ion-icon name="wallet-outline"></ion-icon> Cash on delivery</span>
          </div>
        </div>

        <div class="auth-card">
          <h2>Welcome back</h2>
          <p class="sub">Sign in to your account</p>

          <form (ngSubmit)="submit()" #f="ngForm">
            <ion-input
              class="auth-input"
              fill="outline"
              label="Email or username"
              labelPlacement="floating"
              name="login"
              autocomplete="username"
              autocapitalize="off"
              [(ngModel)]="login"
              required
            >
              <ion-icon slot="start" name="person-outline" aria-hidden="true"></ion-icon>
            </ion-input>
            <ion-input
              class="auth-input"
              fill="outline"
              label="Password"
              labelPlacement="floating"
              type="password"
              name="password"
              autocomplete="current-password"
              [(ngModel)]="password"
              required
            >
              <ion-icon slot="start" name="lock-closed-outline" aria-hidden="true"></ion-icon>
              <ion-input-password-toggle slot="end"></ion-input-password-toggle>
            </ion-input>
            <ion-button expand="block" type="submit" class="auth-submit" [disabled]="busy() || !f.valid">
              @if (busy()) {
                <ion-spinner name="crescent"></ion-spinner>
              } @else {
                Sign in
              }
            </ion-button>
          </form>

          <div class="divider">
            <span>New to {{ store.name() }}?</span>
          </div>
          <ion-button expand="block" fill="outline" routerLink="/register">Create an account</ion-button>

          <ion-button fill="clear" size="small" color="medium" class="server-link" (click)="changeServer()">
            <ion-icon name="settings-outline" slot="start"></ion-icon> Server address
          </ion-button>
        </div>
      </div>
    </ion-content>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);

  login = '';
  password = '';
  readonly busy = signal(false);
  readonly store = inject(StoreService);

  constructor() {
    this.store.reload();
  }

  /** Lets the user point the app at a different server (e.g. a new public link) without a new APK. */
  async changeServer(): Promise<void> {
    const value = await this.ui.prompt('Server address', {
      label: 'https://example.trycloudflare.com',
      value: API.replace(/\/api$/, ''),
      message: 'Paste the address shown on the computer running the store. Leave empty to use the default.',
    });
    if (value === null) return;
    if (value === '') {
      saveServer(null);
    } else {
      const apiUrl = normalizeServer(value);
      if (!apiUrl) {
        void this.ui.toast('That does not look like a web address.');
        return;
      }
      try {
        const response = await fetch(`${apiUrl}/store`);
        if (!response.ok) throw new Error(String(response.status));
      } catch {
        void this.ui.toast('Could not reach that server. Check the address and that the store is running.');
        return;
      }
      saveServer(apiUrl);
    }
    this.auth.clear();
    window.location.reload();
  }

  submit(): void {
    this.busy.set(true);
    this.auth.login(this.login.trim(), this.password).subscribe({
      next: () => {
        this.busy.set(false);
        this.password = '';
        void this.auth.goHome();
      },
      error: (err) => {
        this.busy.set(false);
        this.ui.error(err);
      },
    });
  }
}
