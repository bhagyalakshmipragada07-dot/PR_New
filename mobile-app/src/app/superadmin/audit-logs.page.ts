import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';

import { IONIC, completeRefresh } from '../core/ionic';
import type { AuditLog } from '../core/models';
import { UiService } from '../core/ui.service';

import { SuperAdminService } from './superadmin.service';

@Component({
  selector: 'app-audit-logs',
  imports: [DatePipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/superadmin/settings"></ion-back-button></ion-buttons>
        <ion-title>Audit logs</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      <ion-list>
        @for (log of logs(); track log.id) {
          <ion-item>
            <ion-label class="ion-text-wrap">
              <h3>{{ log.action }}</h3>
              @if (log.details) { <p>{{ log.details }}</p> }
              <p class="muted">{{ log.userEmail ?? 'system' }}@if (log.businessId) { · business #{{ log.businessId }} } · {{ log.createdAt | date: 'medium' }}</p>
            </ion-label>
          </ion-item>
        } @empty {
          <div class="empty"><ion-icon name="document-text-outline"></ion-icon>No activity yet.</div>
        }
      </ion-list>
    </ion-content>
  `,
})
export class AuditLogsPage {
  private readonly api = inject(SuperAdminService);
  private readonly ui = inject(UiService);
  readonly logs = signal<AuditLog[]>([]);

  constructor() {
    this.load();
  }

  load(event?: Event): void {
    this.api.auditLogs(200).subscribe({
      next: (l) => {
        this.logs.set(l);
        if (event) completeRefresh(event);
      },
      error: (e) => {
        if (event) completeRefresh(event);
        this.ui.error(e);
      },
    });
  }
}
