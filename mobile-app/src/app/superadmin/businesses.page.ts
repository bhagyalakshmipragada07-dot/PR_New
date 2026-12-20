import { DatePipe } from '@angular/common';
import { Component, inject, input, signal, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

import { statusColor } from '../core/api';
import { IONIC, completeRefresh } from '../core/ionic';
import type { BusinessRow, BusinessStatus } from '../core/models';
import { UiService } from '../core/ui.service';

import { SuperAdminService } from './superadmin.service';

@Component({
  selector: 'app-businesses',
  imports: [RouterLink, DatePipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>Businesses</ion-title></ion-toolbar>
      <ion-toolbar>
        <ion-searchbar placeholder="Search name or owner email" [debounce]="350" (ionInput)="onSearch($event)"></ion-searchbar>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment [scrollable]="true" [value]="filter()" (ionChange)="setFilter($event.detail.value)">
          @for (s of filters; track s) {
            <ion-segment-button [value]="s"><ion-label>{{ s }}</ion-label></ion-segment-button>
          }
        </ion-segment>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      <ion-list>
        @for (b of businesses(); track b.id) {
          <ion-item [routerLink]="['/superadmin/businesses', b.id]" detail>
            <ion-label>
              <h2>{{ b.name }}</h2>
              <p>{{ b.category ?? 'No category' }} · {{ b.ownerName }} ({{ b.ownerEmail }})</p>
              <p>Registered {{ b.createdAt | date: 'mediumDate' }}</p>
            </ion-label>
            <ion-badge slot="end" [color]="color(b.status)">{{ b.status }}</ion-badge>
          </ion-item>
        } @empty {
          <div class="empty"><ion-icon name="business-outline"></ion-icon>No businesses found.</div>
        }
      </ion-list>
      <ion-fab slot="fixed" vertical="bottom" horizontal="end">
        <ion-fab-button routerLink="/superadmin/businesses/new" aria-label="Create business"><ion-icon name="add-outline"></ion-icon></ion-fab-button>
      </ion-fab>
    </ion-content>
  `,
})
export class BusinessesPage implements OnInit {
  private readonly api = inject(SuperAdminService);
  private readonly ui = inject(UiService);

  /** Set from dashboard links (?status=Pending). */
  readonly status = input<string>();
  readonly filters = ['All', 'Pending', 'Active', 'Suspended', 'Rejected'];
  readonly filter = signal('All');
  readonly businesses = signal<BusinessRow[]>([]);
  readonly color = statusColor;
  private search = '';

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

  onSearch(event: Event): void {
    this.search = ((event.target as HTMLIonSearchbarElement).value ?? '').trim();
    this.load();
  }

  load(event?: Event): void {
    const f = this.filter();
    this.api.businesses(f === 'All' ? null : (f as BusinessStatus), this.search).subscribe({
      next: (b) => {
        this.businesses.set(b);
        if (event) completeRefresh(event);
      },
      error: (e) => {
        if (event) completeRefresh(event);
        this.ui.error(e);
      },
    });
  }
}
