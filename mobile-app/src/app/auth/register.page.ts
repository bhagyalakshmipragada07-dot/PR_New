import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import { UiService } from '../core/ui.service';

@Component({
  selector: 'app-register',
  imports: [FormsModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/login"></ion-back-button></ion-buttons>
        <ion-title>Create account</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <form (ngSubmit)="submit()" #f="ngForm" class="auth-wrap">
        <ion-list lines="full" class="form-list">
          <ion-item>
            <ion-input
              label="Full name"
              labelPlacement="stacked"
              name="name"
              [(ngModel)]="form.name"
              required
              minlength="2"
            ></ion-input>
          </ion-item>
          <ion-item>
            <ion-input
              label="Email"
              labelPlacement="stacked"
              type="email"
              name="email"
              [(ngModel)]="form.email"
              required
              email
            ></ion-input>
          </ion-item>
          <ion-item>
            <ion-input
              label="Phone (optional)"
              labelPlacement="stacked"
              type="tel"
              name="phone"
              [(ngModel)]="form.phone"
            ></ion-input>
          </ion-item>
          <ion-item>
            <ion-input
              label="Password (min 8 characters)"
              labelPlacement="stacked"
              type="password"
              name="password"
              [(ngModel)]="form.password"
              required
              minlength="8"
            >
              <ion-input-password-toggle slot="end"></ion-input-password-toggle>
            </ion-input>
          </ion-item>
        </ion-list>
        <ion-button expand="block" type="submit" [disabled]="busy() || !f.valid">Create account</ion-button>
      </form>
    </ion-content>
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);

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
