import { DatePipe } from '@angular/common';
import { Component, inject, input, signal, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

import { statusColor } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { Order, OrderStatus } from '../core/models';
import { UiService } from '../core/ui.service';

import { AdminService } from './admin.service';

@Component({
  selector: 'app-admin-orders',
  imports: [RouterLink, DatePipe, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>Orders</ion-title></ion-toolbar>
      <ion-toolbar>
        <ion-segment [scrollable]="true" [value]="filter()" (ionChange)="setFilter($event.detail.value)">
          @for (s of filters; track s) {
            <ion-segment-button [value]="s"
              ><ion-label>{{ s }}</ion-label></ion-segment-button
            >
          }
        </ion-segment>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"
        ><ion-refresher-content></ion-refresher-content
      ></ion-refresher>
      <ion-list>
        @for (o of orders(); track o.id) {
          <ion-item [routerLink]="['/admin/orders', o.id]" detail>
            <ion-label>
              <h2>#{{ o.id }} · {{ o.customer.name }}</h2>
              <p>{{ o.createdAt | date: 'medium' }} · {{ o.items.length }} item(s)</p>
              <p>
                <strong>{{ o.total | money }}</strong>
              </p>
            </ion-label>
            <ion-badge slot="end" [color]="color(o.status)">{{ o.status }}</ion-badge>
          </ion-item>
        } @empty {
          <div class="empty"><ion-icon name="receipt-outline"></ion-icon>No orders here.</div>
        }
      </ion-list>
    </ion-content>
  `,
})
export class AdminOrdersPage implements OnInit {
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);

  /** Set from the dashboard link (?status=Pending). */
  readonly status = input<string>();
  readonly filters = ['All', 'Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  readonly filter = signal('All');
  readonly orders = signal<Order[]>([]);
  readonly color = statusColor;

  ngOnInit(): void {
    const s = this.status();
    if (s && this.filters.includes(s)) this.filter.set(s);
  }

  ionViewWillEnter(): void {
    this.load();
  }

  setFilter(value: unknown): void {
    this.filter.set(String(value ?? 'All'));
    this.load();
  }

  load(event?: Event): void {
    const f = this.filter();
    this.admin.orders(f === 'All' ? null : (f as OrderStatus)).subscribe({
      next: (o) => {
        this.orders.set(o);
        if (event) completeRefresh(event);
      },
      error: (e) => {
        if (event) completeRefresh(event);
        this.ui.error(e);
      },
    });
  }
}
