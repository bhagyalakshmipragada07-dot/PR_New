import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { AdminDashboard } from '../core/models';
import { StoreService } from '../core/store.service';
import { UiService } from '../core/ui.service';

import { AdminService } from './admin.service';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"
        ><ion-title>{{ store.name() }} · Admin</ion-title></ion-toolbar
      >
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"
        ><ion-refresher-content></ion-refresher-content
      ></ion-refresher>
      @if (data(); as d) {
        <div class="stats">
          <div class="stat">
            <span class="value">{{ d.totalSales | money }}</span><span class="label">Total sales (delivered)</span>
          </div>
          <div class="stat clickable" routerLink="/admin/orders">
            <span class="value">{{ d.totalOrders }}</span><span class="label">Total orders</span>
          </div>
          <div
            class="stat clickable"
            [class.warn]="d.pendingOrders > 0"
            routerLink="/admin/orders"
            [queryParams]="{ status: 'Pending' }"
          >
            <span class="value">{{ d.pendingOrders }}</span><span class="label">Pending orders</span>
          </div>
          <div class="stat clickable" [class.warn]="d.pendingCustomers > 0" routerLink="/admin/customers">
            <span class="value">{{ d.pendingCustomers }}</span><span class="label">Customers waiting for approval</span>
          </div>
          <div class="stat clickable" routerLink="/admin/customers">
            <span class="value">{{ d.totalCustomers }}</span><span class="label">Approved customers</span>
          </div>
          <div class="stat clickable" routerLink="/admin/products">
            <span class="value">{{ d.totalProducts }}</span><span class="label">Active products</span>
          </div>
          <div
            class="stat clickable"
            [class.warn]="d.lowStockProducts > 0"
            routerLink="/admin/products"
            [queryParams]="{ lowStock: true }"
          >
            <span class="value">{{ d.lowStockProducts }}</span><span class="label">Low stock (≤ 5)</span>
          </div>
        </div>

        <ion-list>
          <ion-list-header><ion-label>Best-selling products</ion-label></ion-list-header>
          @for (b of d.bestSellers; track b.productId; let i = $index) {
            <ion-item>
              <ion-badge slot="start" color="medium">{{ i + 1 }}</ion-badge>
              <ion-label>{{ b.productName }}</ion-label>
              <ion-note slot="end">{{ b.quantitySold }} sold</ion-note>
            </ion-item>
          } @empty {
            <ion-item lines="none"><ion-label class="muted">No sales yet.</ion-label></ion-item>
          }
        </ion-list>
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>
  `,
})
export class AdminDashboardPage {
  readonly store = inject(StoreService);
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);
  readonly data = signal<AdminDashboard | null>(null);

  ionViewWillEnter(): void {
    this.load();
  }

  load(event?: Event): void {
    this.admin.dashboard().subscribe({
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
