import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal, type OnInit } from '@angular/core';

import { NEXT_ORDER_STATUSES, statusColor } from '../core/api';
import { MoneyPipe, WordsPipe } from '../core/format';
import { IONIC } from '../core/ionic';
import type { Order, OrderStatus } from '../core/models';
import { UiService } from '../core/ui.service';

import { AdminService } from './admin.service';

@Component({
  selector: 'app-admin-order-detail',
  imports: [DatePipe, MoneyPipe, WordsPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/admin/orders"></ion-back-button></ion-buttons>
        <ion-title>Order #{{ id() }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (order(); as o) {
        <ion-list>
          <ion-item>
            <ion-label>
              <h2>Status</h2>
              <p>Updated {{ o.updatedAt | date: 'medium' }}</p>
            </ion-label>
            <ion-badge slot="end" [color]="color(o.status)">{{ o.status }}</ion-badge>
          </ion-item>
          <ion-list-header><ion-label>Customer</ion-label></ion-list-header>
          <ion-item>
            <ion-icon name="person-outline" slot="start"></ion-icon>
            <ion-label>
              <h3>{{ o.customer.name }}</h3>
              <p>
                {{ o.customer.email }}
                @if (o.customer.phone) {
                  · {{ o.customer.phone }}
                }
              </p>
            </ion-label>
          </ion-item>
          <ion-item>
            <ion-icon name="location-outline" slot="start"></ion-icon>
            <ion-label class="ion-text-wrap">{{ o.deliveryAddress }}</ion-label>
          </ion-item>
          <ion-list-header><ion-label>Items</ion-label></ion-list-header>
          @for (item of o.items; track item.productId) {
            <ion-item>
              <ion-label
                >{{ item.quantity }} × {{ item.productName }}
                <p>{{ item.price | money }} each</p></ion-label
              >
              <ion-note slot="end">{{ item.lineTotal | money }}</ion-note>
            </ion-item>
          }
          <div class="total-row">
            <span>Total</span><span>{{ o.total | money }}</span>
          </div>
          <ion-item>
            <ion-icon name="wallet-outline" slot="start"></ion-icon>
            <ion-label>{{ o.paymentMethod | words }}</ion-label>
            <ion-badge slot="end" [color]="color(o.paymentStatus)">{{ o.paymentStatus }}</ion-badge>
          </ion-item>
        </ion-list>

        @for (next of nextStatuses(); track next) {
          <ion-button
            expand="block"
            class="ion-margin-horizontal ion-margin-bottom"
            [color]="next === 'Cancelled' ? 'danger' : 'primary'"
            [fill]="next === 'Cancelled' ? 'outline' : 'solid'"
            (click)="setStatus(next)"
            [disabled]="busy()"
          >
            {{ next === 'Cancelled' ? 'Cancel order' : 'Mark as ' + next }}
          </ion-button>
        }
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>
  `,
})
export class AdminOrderDetailPage implements OnInit {
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);

  readonly id = input.required<string>();
  readonly order = signal<Order | null>(null);
  readonly busy = signal(false);
  readonly color = statusColor;
  readonly nextStatuses = computed(() => (this.order() ? NEXT_ORDER_STATUSES[this.order()!.status] : []));

  ngOnInit(): void {
    this.admin.order(Number(this.id())).subscribe({ next: (o) => this.order.set(o), error: (e) => this.ui.error(e) });
  }

  async setStatus(status: OrderStatus): Promise<void> {
    if (status === 'Cancelled') {
      const ok = await this.ui.confirm(
        'Cancel this order?',
        'The items will be returned to stock.',
        'Cancel order',
        true,
      );
      if (!ok) return;
    }
    this.busy.set(true);
    this.admin.setOrderStatus(Number(this.id()), status).subscribe({
      next: (o) => {
        this.busy.set(false);
        this.order.set(o);
        void this.ui.toast(`Order marked as ${o.status}.`);
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }
}
