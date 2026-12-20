import { Component, inject, signal } from '@angular/core';

import { statusColor } from '../core/api';
import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import type { MyBusiness } from '../core/models';
import { UiService } from '../core/ui.service';

import { AdminService } from './admin.service';

@Component({
  selector: 'app-business-status',
  imports: [...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>MultiMart for Business</ion-title></ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (business(); as b) {
        <div class="empty">
          @switch (b.status) {
            @case ('Pending') {
              <ion-icon name="hourglass-outline" color="warning"></ion-icon>
              <h2>Waiting for approval</h2>
              <p>The MultiMart team is reviewing <strong>{{ b.name }}</strong>. You can manage products once it is approved.</p>
            }
            @case ('Rejected') {
              <ion-icon name="close-circle-outline" color="danger"></ion-icon>
              <h2>Registration rejected</h2>
              <p>{{ b.statusReason || 'Please contact MultiMart support for details.' }}</p>
            }
            @case ('Suspended') {
              <ion-icon name="alert-circle-outline" color="danger"></ion-icon>
              <h2>Business suspended</h2>
              <p>{{ b.statusReason || 'Please contact MultiMart support for details.' }}</p>
            }
            @default {
              <ion-icon name="checkmark-circle-outline" color="success"></ion-icon>
              <h2>Your business is active</h2>
            }
          }
          <ion-badge [color]="color(b.status)">{{ b.status }}</ion-badge>
        </div>
        <ion-button expand="block" (click)="check()" [disabled]="busy()">
          <ion-icon name="refresh-outline" slot="start"></ion-icon> Check status
        </ion-button>
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
      <ion-button expand="block" fill="clear" color="medium" (click)="auth.logout()">Sign out</ion-button>
    </ion-content>
  `,
})
export class BusinessStatusPage {
  readonly auth = inject(AuthService);
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);

  readonly business = signal<MyBusiness | null>(null);
  readonly busy = signal(false);
  readonly color = statusColor;

  ionViewWillEnter(): void {
    this.check();
  }

  check(): void {
    this.busy.set(true);
    this.admin.myBusiness().subscribe({
      next: (b) => {
        this.busy.set(false);
        this.business.set(b);
        if (b.status === 'Active') {
          this.auth.reloadUser().subscribe(() => void this.auth.goHome());
        }
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }
}
