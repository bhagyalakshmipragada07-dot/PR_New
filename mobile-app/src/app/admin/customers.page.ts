import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';

import { statusColor } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { AdminCustomer, ApprovalStatus } from '../core/models';
import { UiService } from '../core/ui.service';

import { AdminService } from './admin.service';

/** New customers sign up and wait here until the admin approves them. */
@Component({
  selector: 'app-admin-customers',
  imports: [DatePipe, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>Customers</ion-title></ion-toolbar>
      <ion-toolbar>
        <ion-segment [value]="status()" (ionChange)="pick($event)">
          <ion-segment-button value="Pending"><ion-label>Waiting</ion-label></ion-segment-button>
          <ion-segment-button value="Approved"><ion-label>Approved</ion-label></ion-segment-button>
          <ion-segment-button value="Rejected"><ion-label>Rejected</ion-label></ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"
        ><ion-refresher-content></ion-refresher-content
      ></ion-refresher>
      <ion-list>
        @for (c of customers(); track c.id) {
          <ion-item>
            <ion-icon name="person-circle-outline" slot="start"></ion-icon>
            <ion-label class="ion-text-wrap">
              <h2>
                {{ c.name }}
                @if (!c.isActive) {
                  <ion-badge color="danger">Suspended</ion-badge>
                }
              </h2>
              <p>
                {{ c.email }}
                @if (c.phone) {
                  · {{ c.phone }}
                }
              </p>
              <p>
                Joined {{ c.registeredAt | date: 'mediumDate' }}
                @if (c.approvalStatus === 'Approved') {
                  · {{ c.orderCount }} order(s) · {{ c.totalSpent | money }}
                }
              </p>
              <div class="ion-margin-top">
                @if (c.approvalStatus !== 'Approved') {
                  <ion-button size="small" color="success" (click)="approve(c)">
                    <ion-icon name="checkmark-circle-outline" slot="start"></ion-icon> Approve
                  </ion-button>
                }
                @if (c.approvalStatus === 'Pending') {
                  <ion-button size="small" color="danger" fill="outline" (click)="reject(c)">
                    <ion-icon name="close-circle-outline" slot="start"></ion-icon> Reject
                  </ion-button>
                }
                @if (c.approvalStatus === 'Approved') {
                  <ion-button
                    size="small"
                    fill="outline"
                    [color]="c.isActive ? 'danger' : 'success'"
                    (click)="toggleActive(c)"
                  >
                    {{ c.isActive ? 'Suspend' : 'Re-activate' }}
                  </ion-button>
                }
              </div>
            </ion-label>
            <ion-badge slot="end" [color]="color(c.approvalStatus)">{{ c.approvalStatus }}</ion-badge>
          </ion-item>
        } @empty {
          <div class="empty">
            <ion-icon name="people-outline"></ion-icon>
            @switch (status()) {
              @case ('Pending') {
                No customers are waiting for approval.
              }
              @case ('Approved') {
                No approved customers yet.
              }
              @default {
                No rejected customers.
              }
            }
          </div>
        }
      </ion-list>
    </ion-content>
  `,
})
export class AdminCustomersPage {
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);
  readonly customers = signal<AdminCustomer[]>([]);
  readonly status = signal<ApprovalStatus>('Pending');
  readonly color = statusColor;

  ionViewWillEnter(): void {
    this.load();
  }

  pick(event: Event): void {
    this.status.set((event as CustomEvent<{ value: ApprovalStatus }>).detail.value);
    this.load();
  }

  load(event?: Event): void {
    this.admin.customers(this.status()).subscribe({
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

  approve(c: AdminCustomer): void {
    this.admin.approveCustomer(c.id).subscribe({
      next: () => {
        void this.ui.toast(`${c.name} can now see the clothes.`);
        this.load();
      },
      error: (e) => this.ui.error(e),
    });
  }

  async reject(c: AdminCustomer): Promise<void> {
    if (!(await this.ui.confirm('Reject customer?', `${c.name} will not be able to sign in.`, 'Reject', true))) return;
    this.admin.rejectCustomer(c.id).subscribe({ next: () => this.load(), error: (e) => this.ui.error(e) });
  }

  toggleActive(c: AdminCustomer): void {
    this.admin
      .setCustomerActive(c.id, !c.isActive)
      .subscribe({ next: () => this.load(), error: (e) => this.ui.error(e) });
  }
}
