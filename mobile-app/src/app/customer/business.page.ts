import { Component, inject, input, signal, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

import { imageUrl } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { BusinessSummary, NamedItem, ProductSummary } from '../core/models';
import { UiService } from '../core/ui.service';

import { CustomerService } from './customer.service';

@Component({
  selector: 'app-business',
  imports: [RouterLink, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/customer/home"></ion-back-button></ion-buttons>
        <ion-title>{{ business()?.name ?? 'Shop' }}</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar placeholder="Search this shop" [debounce]="350" (ionInput)="onSearch($event)"></ion-searchbar>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="loadProducts($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>

      @if (business(); as b) {
        <div class="ion-padding-horizontal ion-padding-top">
          @if (b.description) { <p class="muted">{{ b.description }}</p> }
          @if (b.address) { <p class="muted"><ion-icon name="location-outline"></ion-icon> {{ b.address }}</p> }
        </div>
      }

      @if (categories().length) {
        <div class="ion-padding-horizontal">
          <ion-chip [outline]="categoryId() !== null" (click)="pickCategory(null)">All</ion-chip>
          @for (c of categories(); track c.id) {
            <ion-chip [outline]="categoryId() !== c.id" (click)="pickCategory(c.id)">{{ c.name }}</ion-chip>
          }
        </div>
      }

      @if (loading()) {
        <div class="center"><ion-spinner></ion-spinner></div>
      } @else {
        <div class="product-grid">
          @for (p of products(); track p.id) {
            <ion-card class="product-card" [routerLink]="['/customer/home/product', p.id]">
              <img [src]="img(p.imageUrl)" [alt]="p.name" />
              <ion-card-content>
                <p class="name">{{ p.name }}</p>
                <span class="price">{{ p.price | money }}</span>
                @if (p.stock === 0) { <p><ion-text color="danger">Out of stock</ion-text></p> }
                @if (p.rating) { <p class="stars"><ion-icon name="star"></ion-icon> {{ p.rating.toFixed(1) }} ({{ p.reviewCount }})</p> }
              </ion-card-content>
            </ion-card>
          }
        </div>
        @if (!products().length) {
          <div class="empty"><ion-icon name="cube-outline"></ion-icon>No products yet.</div>
        }
      }
    </ion-content>
  `,
})
export class BusinessPage implements OnInit {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);

  readonly id = input.required<string>();
  readonly business = signal<BusinessSummary | null>(null);
  readonly categories = signal<NamedItem[]>([]);
  readonly products = signal<ProductSummary[]>([]);
  readonly categoryId = signal<number | null>(null);
  readonly loading = signal(true);
  readonly img = imageUrl;
  private search = '';

  ngOnInit(): void {
    const id = Number(this.id());
    this.customer.business(id).subscribe({ next: (b) => this.business.set(b), error: (e) => this.ui.error(e) });
    this.customer.categoriesOf(id).subscribe({ next: (c) => this.categories.set(c) });
    this.loadProducts();
  }

  loadProducts(event?: Event): void {
    this.customer
      .products({ businessId: Number(this.id()), categoryId: this.categoryId(), search: this.search, pageSize: 100 })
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
    this.search = ((event.target as HTMLIonSearchbarElement).value ?? '').trim();
    this.loadProducts();
  }

  pickCategory(id: number | null): void {
    this.categoryId.set(id);
    this.loadProducts();
  }
}
