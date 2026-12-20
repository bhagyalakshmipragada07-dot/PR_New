import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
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
      <ion-toolbar>
        <ion-title>{{ store.name() }}</ion-title>
        <ion-buttons slot="end">
          <ion-button routerLink="/admin/products/new">
            <ion-icon name="add-outline" slot="start"></ion-icon> Add product
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>
      <div class="hello ion-padding-top">
        <h2>Hello, {{ name() }}</h2>
        <p>Here is how your store is doing.</p>
      </div>
      @if (data(); as d) {
        <div class="stats">
          <div class="stat hero">
            <span class="stat-icon"><ion-icon name="wallet-outline"></ion-icon></span>
            <span class="value">{{ d.totalSales | money }}</span>
            <span class="label">Total sales (delivered orders)</span>
          </div>
          <div class="stat clickable" [class.warn]="d.pendingCustomers > 0" routerLink="/admin/customers">
            <span class="stat-icon"><ion-icon name="person-add-outline"></ion-icon></span>
            <span class="value">{{ d.pendingCustomers }}</span>
            <span class="label">Waiting for approval</span>
          </div>
          <div
            class="stat clickable"
            [class.warn]="d.pendingOrders > 0"
            routerLink="/admin/orders"
            [queryParams]="{ status: 'Pending' }"
          >
            <span class="stat-icon"><ion-icon name="hourglass-outline"></ion-icon></span>
            <span class="value">{{ d.pendingOrders }}</span>
            <span class="label">New orders</span>
          </div>
          <div class="stat clickable" routerLink="/admin/orders">
            <span class="stat-icon"><ion-icon name="receipt-outline"></ion-icon></span>
            <span class="value">{{ d.totalOrders }}</span>
            <span class="label">Total orders</span>
          </div>
          <div class="stat clickable" routerLink="/admin/customers">
            <span class="stat-icon"><ion-icon name="people-outline"></ion-icon></span>
            <span class="value">{{ d.totalCustomers }}</span>
            <span class="label">Customers</span>
          </div>
          <div class="stat clickable" routerLink="/admin/products">
            <span class="stat-icon"><ion-icon name="shirt-outline"></ion-icon></span>
            <span class="value">{{ d.totalProducts }}</span>
            <span class="label">Products for sale</span>
          </div>
          <div
            class="stat clickable"
            [class.warn]="d.lowStockProducts > 0"
            routerLink="/admin/products"
            [queryParams]="{ lowStock: true }"
          >
            <span class="stat-icon"><ion-icon name="alert-circle-outline"></ion-icon></span>
            <span class="value">{{ d.lowStockProducts }}</span>
            <span class="label">Low stock (5 or less)</span>
          </div>
        </div>

        <ion-list>
          <ion-list-header><ion-label>Best sellers</ion-label></ion-list-header>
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
  private readonly auth = inject(AuthService);
  readonly name = computed(() => (this.auth.user()?.name ?? 'Admin').split(' ')[0]);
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
