import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { imageUrl } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { BusinessSummary, NamedItem, ProductSummary } from '../core/models';
import { UiService } from '../core/ui.service';

import { CustomerService } from './customer.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>MultiMart</ion-title></ion-toolbar>
      <ion-toolbar>
        <ion-searchbar placeholder="Search shops or products" [debounce]="350" (ionInput)="onSearch($event)"></ion-searchbar>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>

      @if (search()) {
        <h2 class="section-title">Products matching "{{ search() }}"</h2>
        <div class="product-grid">
          @for (p of products(); track p.id) {
            <ion-card class="product-card" [routerLink]="['/customer/home/product', p.id]">
              <img [src]="img(p.imageUrl)" [alt]="p.name" />
              <ion-card-content>
                <p class="name">{{ p.name }}</p>
                <span class="price">{{ p.price | money }}</span>
                <p class="muted">{{ p.businessName }}</p>
              </ion-card-content>
            </ion-card>
          } @empty {
            <p class="muted ion-padding">No products found.</p>
          }
        </div>
      }

      <div class="ion-padding-horizontal ion-padding-top">
        <ion-chip [outline]="categoryId() !== null" (click)="pickCategory(null)">All</ion-chip>
        @for (c of categories(); track c.id) {
          <ion-chip [outline]="categoryId() !== c.id" (click)="pickCategory(c.id)">{{ c.name }}</ion-chip>
        }
      </div>

      <h2 class="section-title">Shops</h2>
      @if (loading()) {
        <div class="center"><ion-spinner></ion-spinner></div>
      } @else {
        <ion-list>
          @for (b of businesses(); track b.id) {
            <ion-item [routerLink]="['/customer/home/business', b.id]" detail>
              <ion-icon name="storefront-outline" slot="start" color="primary"></ion-icon>
              <ion-label>
                <h2>{{ b.name }}</h2>
                <p>{{ b.category }}@if (b.address) { · {{ b.address }} }</p>
                @if (b.description) { <p>{{ b.description }}</p> }
              </ion-label>
            </ion-item>
          } @empty {
            <div class="empty"><ion-icon name="storefront-outline"></ion-icon>No shops found.</div>
          }
        </ion-list>
      }
    </ion-content>
  `,
})
export class HomePage {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);

  readonly categories = signal<NamedItem[]>([]);
  readonly businesses = signal<BusinessSummary[]>([]);
  readonly products = signal<ProductSummary[]>([]);
  readonly categoryId = signal<number | null>(null);
  readonly search = signal('');
  readonly loading = signal(true);
  readonly img = imageUrl;

  constructor() {
    this.customer.businessCategories().subscribe({ next: (c) => this.categories.set(c) });
    this.load();
  }

  load(event?: Event): void {
    const term = this.search();
    this.customer.businesses(term || undefined, this.categoryId()).subscribe({
      next: (b) => {
        this.businesses.set(b);
        this.loading.set(false);
        if (event) completeRefresh(event);
      },
      error: (err) => {
        this.loading.set(false);
        if (event) completeRefresh(event);
        this.ui.error(err);
      },
    });
    if (term) {
      this.customer.products({ search: term, pageSize: 40 }).subscribe({ next: (r) => this.products.set(r.items) });
    } else {
      this.products.set([]);
    }
  }

  onSearch(event: Event): void {
    this.search.set(((event.target as HTMLIonSearchbarElement).value ?? '').trim());
    this.load();
  }

  pickCategory(id: number | null): void {
    this.categoryId.set(id);
    this.load();
  }
}
