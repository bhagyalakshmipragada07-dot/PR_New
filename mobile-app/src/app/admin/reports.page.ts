import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { MoneyPipe } from '../core/format';
import { IONIC } from '../core/ionic';
import type { SalesReport } from '../core/models';
import { UiService } from '../core/ui.service';

import { AdminService } from './admin.service';

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

@Component({
  selector: 'app-admin-reports',
  imports: [FormsModule, DatePipe, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/admin/more"></ion-back-button></ion-buttons>
        <ion-title>Sales report</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-list lines="full">
        <ion-item
          ><ion-input label="From" labelPlacement="stacked" type="date" [(ngModel)]="from"></ion-input
        ></ion-item>
        <ion-item><ion-input label="To" labelPlacement="stacked" type="date" [(ngModel)]="to"></ion-input></ion-item>
      </ion-list>
      <ion-button expand="block" class="ion-margin" (click)="load()">Run report</ion-button>

      @if (report(); as r) {
        <div class="stats">
          <div class="stat">
            <span class="value">{{ r.deliveredSales | money }}</span><span class="label">Delivered sales</span>
          </div>
          <div class="stat">
            <span class="value">{{ r.totalOrders }}</span><span class="label">Orders placed</span>
          </div>
          <div class="stat">
            <span class="value">{{ r.deliveredOrders }}</span><span class="label">Delivered</span>
          </div>
          <div class="stat">
            <span class="value">{{ r.cancelledOrders }}</span><span class="label">Cancelled</span>
          </div>
        </div>

        <ion-list>
          <ion-list-header><ion-label>By day</ion-label></ion-list-header>
          @for (d of r.daily; track d.date) {
            <ion-item>
              <ion-label
                >{{ d.date | date: 'mediumDate' }}
                <p>{{ d.orders }} order(s)</p></ion-label
              >
              <ion-note slot="end">{{ d.sales | money }}</ion-note>
            </ion-item>
          } @empty {
            <ion-item lines="none"><ion-label class="muted">No orders in this period.</ion-label></ion-item>
          }
          <ion-list-header><ion-label>Top products</ion-label></ion-list-header>
          @for (p of r.topProducts; track p.productId) {
            <ion-item
              ><ion-label>{{ p.productName }}</ion-label
              ><ion-note slot="end">{{ p.quantitySold }} sold</ion-note></ion-item
            >
          }
        </ion-list>
      }
    </ion-content>
  `,
})
export class AdminReportsPage {
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);

  readonly report = signal<SalesReport | null>(null);
  to = isoDate(new Date());
  from = isoDate(new Date(Date.now() - 29 * 24 * 3600 * 1000));

  constructor() {
    this.load();
  }

  load(): void {
    this.admin
      .salesReport(this.from, this.to)
      .subscribe({ next: (r) => this.report.set(r), error: (e) => this.ui.error(e) });
  }
}
