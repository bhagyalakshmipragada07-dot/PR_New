import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import { UiService } from '../core/ui.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, ...IONIC],
  template: `
    <ion-content class="ion-padding">
      <div class="auth-wrap">
        <div class="brand">
          <ion-icon name="storefront-outline"></ion-icon>
          <h1>MultiMart</h1>
          <p>Many shops. One app.</p>
        </div>

        <form (ngSubmit)="submit()" #f="ngForm">
          <ion-list lines="full" class="form-list">
            <ion-item>
              <ion-input label="Email" labelPlacement="stacked" type="email" name="email" autocomplete="email"
                [(ngModel)]="email" required></ion-input>
            </ion-item>
            <ion-item>
              <ion-input label="Password" labelPlacement="stacked" type="password" name="password" autocomplete="current-password"
                [(ngModel)]="password" required>
                <ion-input-password-toggle slot="end"></ion-input-password-toggle>
              </ion-input>
            </ion-item>
          </ion-list>
          <ion-button expand="block" type="submit" [disabled]="busy() || !f.valid">
            @if (busy()) { <ion-spinner name="crescent"></ion-spinner> } @else { Sign in }
          </ion-button>
        </form>

        <div class="links">
          <ion-button fill="clear" routerLink="/register">Create a customer account</ion-button>
          <ion-button fill="clear" routerLink="/register-business">Register your business</ion-button>
        </div>

        @if (showDemo) {
          <ion-card class="demo">
            <ion-card-header><ion-card-subtitle>Demo accounts (development only)</ion-card-subtitle></ion-card-header>
            <ion-card-content>
              @for (d of demoAccounts; track d.email) {
                <ion-chip (click)="useDemo(d.email)">{{ d.label }}</ion-chip>
              }
            </ion-card-content>
          </ion-card>
        }
      </div>
    </ion-content>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);

  email = '';
  password = '';
  readonly busy = signal(false);

  readonly showDemo = !environment.production;
  readonly demoAccounts = [
    { label: 'Super Admin', email: 'superadmin@demo.multimart' },
    { label: 'Clothing Admin', email: 'clothing@demo.multimart' },
    { label: 'Grocery Admin', email: 'grocery@demo.multimart' },
    { label: 'Pending Admin', email: 'beauty@demo.multimart' },
    { label: 'Customer', email: 'customer@demo.multimart' },
  ];

  useDemo(email: string): void {
    this.email = email;
    this.password = 'Demo@12345';
    this.submit();
  }

  submit(): void {
    this.busy.set(true);
    this.auth.login(this.email.trim(), this.password).subscribe({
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
