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
      <ion-toolbar color="primary"><ion-title>My Orders</ion-title></ion-toolbar>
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
  readonly color = statusColor;

  ionViewWillEnter(): void {
    this.load();
  }

  load(event?: Event): void {
    this.customer.orders().subscribe({
      next: (o) => {
        this.orders.set(o);
        this.loading.set(false);
        if (event) completeRefresh(event);
      },
      error: (err) => {
        this.loading.set(false);
        if (event) completeRefresh(event);
        this.ui.error(err);
      },
    });
  }
}
