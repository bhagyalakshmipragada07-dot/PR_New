import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal, type OnInit } from '@angular/core';

import { ORDER_FLOW, statusColor } from '../core/api';
import { MoneyPipe, WordsPipe } from '../core/format';
import { IONIC } from '../core/ionic';
import type { Order, OrderItem } from '../core/models';
import { UiService } from '../core/ui.service';

import { CustomerService } from './customer.service';

@Component({
  selector: 'app-order-detail',
  imports: [DatePipe, MoneyPipe, WordsPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/customer/orders"></ion-back-button></ion-buttons>
        <ion-title>Order #{{ id() }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (order(); as o) {
        @if (o.status === 'Cancelled') {
          <div class="ion-padding"><ion-badge color="danger">Cancelled</ion-badge></div>
        } @else {
          <div class="steps">
            @for (s of flow; track s; let i = $index) {
              <div class="step" [class.done]="i <= stepIndex()">
                <div class="dot"></div>
                {{ s }}
              </div>
            }
          </div>
        }

        <ion-list>
          <ion-item>
            <ion-label>
              <h2>{{ o.businessName }}</h2>
              <p>Placed {{ o.createdAt | date: 'medium' }}</p>
            </ion-label>
            <ion-badge slot="end" [color]="color(o.status)">{{ o.status }}</ion-badge>
          </ion-item>
          @for (item of o.items; track item.productId) {
            <ion-item>
              <ion-label>
                {{ item.quantity }} × {{ item.productName }}
                <p>{{ item.price | money }} each</p>
              </ion-label>
              @if (o.status === 'Delivered') {
                <ion-button slot="end" fill="outline" size="small" (click)="review(item)">
                  <ion-icon name="star-outline" slot="start"></ion-icon>Review
                </ion-button>
              } @else {
                <ion-note slot="end">{{ item.lineTotal | money }}</ion-note>
              }
            </ion-item>
          }
          <div class="total-row">
            <span>Total</span><span>{{ o.total | money }}</span>
          </div>
          <ion-item>
            <ion-icon name="location-outline" slot="start"></ion-icon>
            <ion-label class="ion-text-wrap">{{ o.deliveryAddress }}</ion-label>
          </ion-item>
          <ion-item>
            <ion-icon name="wallet-outline" slot="start"></ion-icon>
            <ion-label>{{ o.paymentMethod | words }}</ion-label>
            <ion-badge slot="end" [color]="color(o.paymentStatus)">{{ o.paymentStatus }}</ion-badge>
          </ion-item>
        </ion-list>

        @if (o.status === 'Pending') {
          <ion-button expand="block" color="danger" fill="outline" class="ion-margin" (click)="cancel()"
            >Cancel order</ion-button
          >
        }
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>
  `,
})
export class OrderDetailPage implements OnInit {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);

  readonly id = input.required<string>();
  readonly order = signal<Order | null>(null);
  readonly flow = ORDER_FLOW;
  readonly color = statusColor;
  readonly stepIndex = computed(() => ORDER_FLOW.indexOf(this.order()?.status ?? 'Pending'));

  ngOnInit(): void {
    this.customer
      .order(Number(this.id()))
      .subscribe({ next: (o) => this.order.set(o), error: (e) => this.ui.error(e) });
  }

  async cancel(): Promise<void> {
    if (!(await this.ui.confirm('Cancel order?', 'This cannot be undone.', 'Cancel order', true))) return;
    this.customer.cancelOrder(Number(this.id())).subscribe({
      next: (o) => {
        this.order.set(o);
        void this.ui.toast('Order cancelled.');
      },
      error: (e) => this.ui.error(e),
    });
  }

  async review(item: OrderItem): Promise<void> {
    const rating = await this.ui.prompt(`Rate ${item.productName}`, {
      label: 'Rating 1-5',
      type: 'number',
      value: '5',
    });
    if (rating === null) return;
    const value = Number(rating);
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      void this.ui.toast('Please enter a rating from 1 to 5.', 'danger');
      return;
    }
    const comment = await this.ui.prompt('Add a comment (optional)', { label: 'Your review' });
    this.customer.review(item.productId, value, comment || null).subscribe({
      next: () => void this.ui.toast('Thanks for your review!'),
      error: (e) => this.ui.error(e),
    });
  }
}
