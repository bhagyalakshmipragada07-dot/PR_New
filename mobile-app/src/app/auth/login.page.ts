import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import { StoreService } from '../core/store.service';
import { UiService } from '../core/ui.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, ...IONIC],
  template: `
    <ion-content class="ion-padding">
      <div class="auth-wrap">
        <div class="brand">
          <ion-icon name="shirt-outline"></ion-icon>
          <h1>{{ store.name() }}</h1>
          @if (store.description()) {
            <p>{{ store.description() }}</p>
          }
        </div>

        <form (ngSubmit)="submit()" #f="ngForm">
          <ion-list lines="full" class="form-list">
            <ion-item>
              <ion-input
                label="Email or username"
                labelPlacement="stacked"
                name="login"
                autocomplete="username"
                autocapitalize="off"
                [(ngModel)]="login"
                required
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-input
                label="Password"
                labelPlacement="stacked"
                type="password"
                name="password"
                autocomplete="current-password"
                [(ngModel)]="password"
                required
              >
                <ion-input-password-toggle slot="end"></ion-input-password-toggle>
              </ion-input>
            </ion-item>
          </ion-list>
          <ion-button expand="block" type="submit" [disabled]="busy() || !f.valid">
            @if (busy()) {
              <ion-spinner name="crescent"></ion-spinner>
            } @else {
              Sign in
            }
          </ion-button>
        </form>

        <div class="links">
          <ion-button fill="clear" routerLink="/register">New customer? Create an account</ion-button>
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
