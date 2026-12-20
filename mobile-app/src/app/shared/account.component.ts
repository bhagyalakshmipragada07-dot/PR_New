import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import { UiService } from '../core/ui.service';

/** Profile details, password change and sign-out. Used by every role. */
@Component({
  selector: 'app-account',
  imports: [FormsModule, ...IONIC],
  template: `
    <ion-list>
      <ion-list-header><ion-label>Account</ion-label></ion-list-header>
      <ion-item>
        <ion-input label="Name" labelPlacement="stacked" [(ngModel)]="name"></ion-input>
      </ion-item>
      <ion-item>
        <ion-input label="Phone" labelPlacement="stacked" type="tel" [(ngModel)]="phone"></ion-input>
      </ion-item>
      <ion-item lines="none">
        <ion-label class="muted">{{ auth.user()?.email }}</ion-label>
        <ion-button slot="end" (click)="saveProfile()" [disabled]="busy() || name.trim().length < 2">Save</ion-button>
      </ion-item>
    </ion-list>

    <ion-list>
      <ion-list-header><ion-label>Change password</ion-label></ion-list-header>
      <ion-item>
        <ion-input
          label="Current password"
          labelPlacement="stacked"
          type="password"
          [(ngModel)]="currentPassword"
        ></ion-input>
      </ion-item>
      <ion-item>
        <ion-input
          label="New password (min 8 characters)"
          labelPlacement="stacked"
          type="password"
          [(ngModel)]="newPassword"
        ></ion-input>
      </ion-item>
      <ion-item lines="none">
        <ion-button
          slot="end"
          (click)="changePassword()"
          [disabled]="busy() || !currentPassword || newPassword.length < 8"
          >Update password</ion-button
        >
      </ion-item>
    </ion-list>

    <ion-button expand="block" color="danger" fill="outline" class="ion-margin" (click)="auth.logout()">
      <ion-icon name="log-out-outline" slot="start"></ion-icon> Sign out
    </ion-button>
  `,
})
export class AccountComponent {
  readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);

  readonly busy = signal(false);
  name = this.auth.user()?.name ?? '';
  phone = this.auth.user()?.phone ?? '';
  currentPassword = '';
  newPassword = '';

  saveProfile(): void {
    this.busy.set(true);
    this.auth.updateProfile(this.name.trim(), this.phone.trim() || null).subscribe({
      next: () => {
        this.busy.set(false);
        void this.ui.toast('Profile saved.');
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }

  changePassword(): void {
    this.busy.set(true);
    this.auth.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: () => {
        this.busy.set(false);
        void this.ui.toast('Password changed. Please sign in again.');
        this.auth.logout();
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }
}
