import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { statusColor } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { Order } from '../core/models';
import { UiService } from '../core/ui.service';

import { CustomerService } from './customer.service';

@Component({
  selector: 'app-orders',
  imports: [RouterLink, DatePipe, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>My Orders</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="refresh()" [disabled]="refreshing()" aria-label="Refresh orders">
            @if (refreshing()) {
              <ion-spinner name="crescent" class="toolbar-spinner"></ion-spinner>
            } @else {
              <ion-icon slot="icon-only" name="refresh-outline"></ion-icon>
            }
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"
        ><ion-refresher-content></ion-refresher-content
      ></ion-refresher>
      @if (loading()) {
        <div class="center"><ion-spinner></ion-spinner></div>
      } @else {
        <ion-list>
          @for (o of orders(); track o.id) {
            <ion-item [routerLink]="['/customer/orders', o.id]" detail>
              <ion-label>
                <h2>Order #{{ o.id }} · {{ o.businessName }}</h2>
                <p>{{ o.createdAt | date: 'medium' }} · {{ o.items.length }} item(s)</p>
                <p>
                  <strong>{{ o.total | money }}</strong>
                </p>
              </ion-label>
              <ion-badge slot="end" [color]="color(o.status)">{{ o.status }}</ion-badge>
            </ion-item>
          } @empty {
            <div class="empty"><ion-icon name="receipt-outline"></ion-icon>You haven't placed any orders yet.</div>
          }
        </ion-list>
      }
    </ion-content>
  `,
})
export class OrdersPage {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);

  readonly orders = signal<Order[]>([]);
  readonly loading = signal(true);
  readonly refreshing = signal(false);
  readonly color = statusColor;

  ionViewWillEnter(): void {
    this.load();
  }

  /** Toolbar refresh button. */
  refresh(): void {
    this.refreshing.set(true);
    this.load(undefined, () => {
      this.refreshing.set(false);
      void this.ui.toast('Orders updated');
    });
  }

  load(event?: Event, done?: () => void): void {
    this.customer.orders().subscribe({
      next: (o) => {
        this.orders.set(o);
        this.loading.set(false);
        if (event) completeRefresh(event);
        done?.();
      },
      error: (err) => {
        this.loading.set(false);
        this.refreshing.set(false);
        if (event) completeRefresh(event);
        this.ui.error(err);
      },
    });
  }
}
