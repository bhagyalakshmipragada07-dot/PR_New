import { Component, inject, signal } from '@angular/core';

import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import { UiService } from '../core/ui.service';

/** Shown to customers whose account the store admin has not approved yet. */
@Component({
  selector: 'app-waiting',
  imports: [...IONIC],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Account approval</ion-title>
        <ion-buttons slot="end"><ion-button (click)="auth.logout()">Sign out</ion-button></ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="status-card">
        @if (auth.user()?.approvalStatus === 'Rejected') {
          <div class="icon-ring"><ion-icon name="close-circle-outline" color="danger"></ion-icon></div>
          <h2>Account not approved</h2>
          <p>Sorry, the store admin did not approve this account. Please contact the store.</p>
        } @else {
          <div class="icon-ring"><ion-icon name="time-outline" color="primary"></ion-icon></div>
          <h2>Almost there!</h2>
          <p>
            Hi {{ auth.user()?.name }}, thanks for signing up! The store admin will review your account. Once it is
            approved you can browse and order our clothes.
          </p>
          <ion-button expand="block" (click)="check()" [disabled]="busy()">
            @if (busy()) {
              <ion-spinner name="crescent"></ion-spinner>
            } @else {
              Check again
            }
          </ion-button>
        }
      </div>
    </ion-content>
  `,
})
export class WaitingPage {
  protected readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);
  readonly busy = signal(false);

  check(): void {
    this.busy.set(true);
    this.auth.reloadUser().subscribe({
      next: (user) => {
        this.busy.set(false);
        if (user.approvalStatus === 'Approved') {
          void this.ui.toast('Your account is approved. Happy shopping!');
          void this.auth.goHome();
        } else {
          void this.ui.toast('Still waiting for approval.');
        }
      },
      error: (err) => {
        this.busy.set(false);
        this.ui.error(err);
      },
    });
  }
}
