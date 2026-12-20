import { DatePipe } from '@angular/common';
import { Component, inject, input, signal, type OnInit } from '@angular/core';

import { statusColor } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC } from '../core/ionic';
import type { BusinessDetail } from '../core/models';
import { UiService } from '../core/ui.service';

import type { BusinessAction } from './superadmin.service';
import { SuperAdminService } from './superadmin.service';

@Component({
  selector: 'app-business-detail',
  imports: [DatePipe, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/superadmin/businesses"></ion-back-button></ion-buttons>
        <ion-title>{{ detail()?.business?.name ?? 'Business' }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (detail(); as d) {
        <ion-list>
          <ion-item>
            <ion-label>
              <h2>{{ d.business.name }}</h2>
              <p>{{ d.business.category ?? 'No category' }} · registered {{ d.business.createdAt | date: 'mediumDate' }}</p>
            </ion-label>
            <ion-badge slot="end" [color]="color(d.business.status)">{{ d.business.status }}</ion-badge>
          </ion-item>
          @if (d.business.statusReason) {
            <ion-item><ion-label class="ion-text-wrap"><p>Reason: {{ d.business.statusReason }}</p></ion-label></ion-item>
          }
          @if (d.description) { <ion-item><ion-label class="ion-text-wrap"><p>{{ d.description }}</p></ion-label></ion-item> }
          @if (d.address || d.phone) {
            <ion-item>
              <ion-icon name="location-outline" slot="start"></ion-icon>
              <ion-label class="ion-text-wrap">{{ d.address }}@if (d.phone) { · {{ d.phone }} }</ion-label>
            </ion-item>
          }

          <ion-list-header><ion-label>Admin account</ion-label></ion-list-header>
          <ion-item>
            <ion-icon name="person-outline" slot="start"></ion-icon>
            <ion-label>
              <h3>{{ d.business.ownerName }}</h3>
              <p>{{ d.business.ownerEmail }}@if (d.business.ownerPhone) { · {{ d.business.ownerPhone }} }</p>
            </ion-label>
            @if (!d.business.ownerIsActive) { <ion-badge slot="end" color="danger">Suspended</ion-badge> }
          </ion-item>
        </ion-list>

        <h2 class="section-title">Performance</h2>
        <div class="stats">
          <div class="stat"><span class="value">{{ d.performance.sales | money }}</span><span class="label">Delivered sales</span></div>
          <div class="stat"><span class="value">{{ d.performance.orders }}</span><span class="label">Orders</span></div>
          <div class="stat"><span class="value">{{ d.performance.products }}</span><span class="label">Active products</span></div>
          <div class="stat"><span class="value">{{ d.performance.customers }}</span><span class="label">Customers</span></div>
        </div>

        <div class="ion-padding">
          @switch (d.business.status) {
            @case ('Pending') {
              <ion-button expand="block" color="success" (click)="act('approve')">Approve</ion-button>
              <ion-button expand="block" color="danger" fill="outline" (click)="act('reject')">Reject</ion-button>
            }
            @case ('Rejected') {
              <ion-button expand="block" color="success" (click)="act('approve')">Approve</ion-button>
            }
            @case ('Active') {
              <ion-button expand="block" color="danger" fill="outline" (click)="act('suspend')">Suspend business</ion-button>
            }
            @case ('Suspended') {
              <ion-button expand="block" color="success" (click)="act('activate')">Re-activate business</ion-button>
            }
          }
        </div>
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>
  `,
})
export class BusinessDetailPage implements OnInit {
  private readonly api = inject(SuperAdminService);
  private readonly ui = inject(UiService);

  readonly id = input.required<string>();
  readonly detail = signal<BusinessDetail | null>(null);
  readonly color = statusColor;

  ngOnInit(): void {
    this.api.business(Number(this.id())).subscribe({ next: (d) => this.detail.set(d), error: (e) => this.ui.error(e) });
  }

  async act(action: BusinessAction): Promise<void> {
    let reason: string | null = null;
    if (action === 'reject' || action === 'suspend') {
      reason = await this.ui.prompt(action === 'reject' ? 'Reject registration' : 'Suspend business', {
        label: 'Reason (shown to the business)',
      });
      if (reason === null) return;
    } else if (!(await this.ui.confirm(action === 'approve' ? 'Approve business?' : 'Re-activate business?', 'It will become visible to customers.'))) {
      return;
    }
    this.api.changeStatus(Number(this.id()), action, reason).subscribe({
      next: (d) => {
        this.detail.set(d);
        void this.ui.toast(`Business is now ${d.business.status}.`);
      },
      error: (e) => this.ui.error(e),
    });
  }
}
