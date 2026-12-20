import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import { StoreService } from '../core/store.service';
import { UiService } from '../core/ui.service';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink, ...IONIC],
  template: `
    <ion-content class="auth-page">
      <div class="auth-layout">
        <div class="auth-hero compact">
          <div class="logo"><ion-icon name="shirt-outline"></ion-icon></div>
          <h1>Join {{ store.name() }}</h1>
          <p>Create your account to start shopping.</p>
        </div>

        <div class="auth-card">
          <h2>Create account</h2>
          <p class="sub">It only takes a minute.</p>

          <div class="auth-note">
            <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
            <span>New accounts are checked by the store. You can shop as soon as the admin approves you.</span>
          </div>

          <form (ngSubmit)="submit()" #f="ngForm">
            <ion-input
              class="auth-input"
              fill="outline"
              label="Full name"
              labelPlacement="floating"
              name="name"
              autocomplete="name"
              [(ngModel)]="form.name"
              required
              minlength="2"
            >
              <ion-icon slot="start" name="person-outline" aria-hidden="true"></ion-icon>
            </ion-input>
            <ion-input
              class="auth-input"
              fill="outline"
              label="Email"
              labelPlacement="floating"
              type="email"
              name="email"
              autocomplete="email"
              [(ngModel)]="form.email"
              required
              email
            >
              <ion-icon slot="start" name="mail-outline" aria-hidden="true"></ion-icon>
            </ion-input>
            <ion-input
              class="auth-input"
              fill="outline"
              label="Phone (optional)"
              labelPlacement="floating"
              type="tel"
              name="phone"
              autocomplete="tel"
              [(ngModel)]="form.phone"
            >
              <ion-icon slot="start" name="call-outline" aria-hidden="true"></ion-icon>
            </ion-input>
            <ion-input
              class="auth-input"
              fill="outline"
              label="Password (min 8 characters)"
              labelPlacement="floating"
              type="password"
              name="password"
              autocomplete="new-password"
              [(ngModel)]="form.password"
              required
              minlength="8"
            >
              <ion-icon slot="start" name="lock-closed-outline" aria-hidden="true"></ion-icon>
              <ion-input-password-toggle slot="end"></ion-input-password-toggle>
            </ion-input>
            <ion-button expand="block" type="submit" class="auth-submit" [disabled]="busy() || !f.valid">
              @if (busy()) {
                <ion-spinner name="crescent"></ion-spinner>
              } @else {
                Create account
              }
            </ion-button>
          </form>

          <div class="divider"><span>Already have an account?</span></div>
          <ion-button expand="block" fill="outline" routerLink="/login">Sign in</ion-button>
        </div>
      </div>
    </ion-content>
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);
  readonly store = inject(StoreService);

  readonly busy = signal(false);
  form = { name: '', email: '', phone: '', password: '' };

  submit(): void {
    this.busy.set(true);
    this.auth.register({ ...this.form, phone: this.form.phone || undefined }).subscribe({
      next: () => {
        this.busy.set(false);
        void this.ui.toast('Account created. The store admin will approve it shortly.');
        void this.auth.goHome();
      },
      error: (err) => {
        this.busy.set(false);
        this.ui.error(err);
      },
    });
  }
}
