import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { imageUrl } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { NamedItem, ProductSummary } from '../core/models';
import { StoreService } from '../core/store.service';
import { UiService } from '../core/ui.service';

import { CustomerService } from './customer.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"
        ><ion-title>{{ store.name() }}</ion-title></ion-toolbar
      >
      <ion-toolbar>
        <ion-searchbar
          placeholder="Search clothes, brands, colours"
          [debounce]="350"
          (ionInput)="onSearch($event)"
        ></ion-searchbar>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"
        ><ion-refresher-content></ion-refresher-content
      ></ion-refresher>

      <div class="ion-padding-horizontal ion-padding-top">
        <ion-chip [outline]="categoryId() !== null" (click)="pickCategory(null)">All</ion-chip>
        @for (c of categories(); track c.id) {
          <ion-chip [outline]="categoryId() !== c.id" (click)="pickCategory(c.id)">{{ c.name }}</ion-chip>
        }
      </div>

      @if (loading()) {
        <div class="center"><ion-spinner></ion-spinner></div>
      } @else {
        <div class="product-grid">
          @for (p of products(); track p.id) {
            <ion-card class="product-card" [routerLink]="['/customer/home/product', p.id]">
              <img [src]="img(p.imageUrl)" [alt]="p.name" />
              <ion-card-content>
                <p class="name">{{ p.name }}</p>
                @if (p.brand) {
                  <p class="muted">{{ p.brand }}</p>
                }
                <span class="price">{{ p.price | money }}</span>
                @if (p.hasVideo) {
                  <ion-icon name="videocam-outline" color="medium" aria-label="Has video"></ion-icon>
                }
                @if (p.stock === 0) {
                  <p><ion-text color="danger">Out of stock</ion-text></p>
                }
              </ion-card-content>
            </ion-card>
          } @empty {
            <div class="empty"><ion-icon name="shirt-outline"></ion-icon>No clothes found.</div>
          }
        </div>
      }
    </ion-content>
  `,
})
export class HomePage {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);
  readonly store = inject(StoreService);

  readonly categories = signal<NamedItem[]>([]);
  readonly products = signal<ProductSummary[]>([]);
  readonly categoryId = signal<number | null>(null);
  readonly search = signal('');
  readonly loading = signal(true);
  readonly img = imageUrl;

  constructor() {
    this.customer.categories().subscribe({ next: (c) => this.categories.set(c) });
    this.load();
  }

  load(event?: Event): void {
    this.customer
      .products({ search: this.search() || undefined, categoryId: this.categoryId(), pageSize: 60 })
      .subscribe({
        next: (r) => {
          this.products.set(r.items);
          this.loading.set(false);
          if (event) completeRefresh(event);
        },
        error: (err) => {
          this.loading.set(false);
          if (event) completeRefresh(event);
          this.ui.error(err);
        },
      });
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
