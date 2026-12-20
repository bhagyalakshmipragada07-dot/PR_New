import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { PlatformDashboard } from '../core/models';
import { UiService } from '../core/ui.service';

import { SuperAdminService } from './superadmin.service';

@Component({
  selector: 'app-platform-dashboard',
  imports: [RouterLink, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>MultiMart Admin</ion-title></ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      @if (data(); as d) {
        <div class="stats">
          <div class="stat clickable" routerLink="/superadmin/businesses"><span class="value">{{ d.totalBusinesses }}</span><span class="label">Registered businesses</span></div>
          <div class="stat clickable" routerLink="/superadmin/businesses" [queryParams]="{ status: 'Active' }"><span class="value">{{ d.activeBusinesses }}</span><span class="label">Active businesses</span></div>
          <div class="stat clickable" [class.warn]="d.pendingBusinesses > 0" routerLink="/superadmin/businesses" [queryParams]="{ status: 'Pending' }">
            <span class="value">{{ d.pendingBusinesses }}</span><span class="label">Pending approvals</span>
          </div>
          <div class="stat clickable" routerLink="/superadmin/businesses" [queryParams]="{ status: 'Suspended' }"><span class="value">{{ d.suspendedBusinesses }}</span><span class="label">Suspended</span></div>
          <div class="stat clickable" routerLink="/superadmin/users"><span class="value">{{ d.totalCustomers }}</span><span class="label">Customers</span></div>
          <div class="stat"><span class="value">{{ d.totalOrders }}</span><span class="label">Total orders</span></div>
        </div>
        <div class="stats" style="grid-template-columns: 1fr">
          <div class="stat"><span class="value">{{ d.totalSales | money }}</span><span class="label">Platform sales (delivered orders)</span></div>
        </div>
        @if (d.pendingBusinesses > 0) {
          <ion-button expand="block" class="ion-margin" routerLink="/superadmin/businesses" [queryParams]="{ status: 'Pending' }">
            Review {{ d.pendingBusinesses }} pending business(es)
          </ion-button>
        }
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>
  `,
})
export class PlatformDashboardPage {
  private readonly api = inject(SuperAdminService);
  private readonly ui = inject(UiService);
  readonly data = signal<PlatformDashboard | null>(null);

  ionViewWillEnter(): void {
    this.load();
  }

  load(event?: Event): void {
    this.api.dashboard().subscribe({
      next: (d) => {
        this.data.set(d);
        if (event) completeRefresh(event);
      },
      error: (e) => {
        if (event) completeRefresh(event);
        this.ui.error(e);
      },
    });
  }
}
