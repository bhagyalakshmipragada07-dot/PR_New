import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';

import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { AdminCustomer } from '../core/models';
import { UiService } from '../core/ui.service';

import { AdminService } from './admin.service';

@Component({
  selector: 'app-admin-customers',
  imports: [DatePipe, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/admin/more"></ion-back-button></ion-buttons>
        <ion-title>Customers</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      <ion-list>
        @for (c of customers(); track c.id) {
          <ion-item>
            <ion-icon name="person-circle-outline" slot="start"></ion-icon>
            <ion-label>
              <h2>{{ c.name }}</h2>
              <p>{{ c.email }}@if (c.phone) { · {{ c.phone }} }</p>
              <p>{{ c.orderCount }} order(s) · last {{ c.lastOrderAt | date: 'mediumDate' }}</p>
            </ion-label>
            <ion-note slot="end">{{ c.totalSpent | money }}</ion-note>
          </ion-item>
        } @empty {
          <div class="empty"><ion-icon name="people-outline"></ion-icon>Customers appear here after their first order.</div>
        }
      </ion-list>
    </ion-content>
  `,
})
export class AdminCustomersPage {
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);
  readonly customers = signal<AdminCustomer[]>([]);

  constructor() {
    this.load();
  }

  load(event?: Event): void {
    this.admin.customers().subscribe({
      next: (c) => {
        this.customers.set(c);
        if (event) completeRefresh(event);
      },
      error: (e) => {
        if (event) completeRefresh(event);
        this.ui.error(e);
      },
    });
  }
}
