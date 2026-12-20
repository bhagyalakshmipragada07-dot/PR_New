import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { imageUrl } from '../core/api';
import { AuthService } from '../core/auth.service';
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
      <ion-toolbar>
        <ion-title>{{ store.name() }}</ion-title>
        <ion-buttons slot="end">
          <ion-button routerLink="/customer/cart" aria-label="Cart">
            <ion-icon slot="icon-only" name="cart-outline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar
          placeholder="Search clothes, brands, colours"
          [debounce]="350"
          (ionInput)="onSearch($event)"
        ></ion-searchbar>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      @if (!search()) {
        <div class="hello">
          <h2>Hi {{ firstName() }} 👋</h2>
          <p>What would you like to wear today?</p>
        </div>
        <div class="promo">
          <small>New season</small>
          <h3>Fresh styles just landed</h3>
          <p>Pay cash on delivery on every order.</p>
        </div>
      }

      <div class="chip-row">
        <ion-chip [class.active]="categoryId() === null" (click)="pickCategory(null)">All</ion-chip>
        @for (c of categories(); track c.id) {
          <ion-chip [class.active]="categoryId() === c.id" (click)="pickCategory(c.id)">{{ c.name }}</ion-chip>
        }
      </div>

      @if (loading()) {
        <div class="center"><ion-spinner></ion-spinner></div>
      } @else {
        <div class="result-count">
          {{ products().length }} {{ products().length === 1 ? 'item' : 'items' }}
          @if (search()) {
            for "{{ search() }}"
          }
        </div>
        <div class="product-grid">
          @for (p of products(); track p.id) {
            <ion-card class="product-card" [routerLink]="['/customer/home/product', p.id]">
              <div class="media" [class.sold-out]="p.stock === 0">
                <img [src]="img(p.imageUrl)" [alt]="p.name" loading="lazy" />
                @if (p.stock === 0) {
                  <span class="tag out">Sold out</span>
                } @else if (p.stock <= 5) {
                  <span class="tag warn">Only {{ p.stock }} left</span>
                }
                @if (p.hasVideo) {
                  <span class="tag right"><ion-icon name="videocam-outline"></ion-icon> Video</span>
                }
              </div>
              <ion-card-content>
                @if (p.brand) {
                  <p class="brand-name">{{ p.brand }}</p>
                }
                <p class="name">{{ p.name }}</p>
                <span class="price">{{ p.price | money }}</span>
              </ion-card-content>
            </ion-card>
          } @empty {
            <div class="empty"><ion-icon name="shirt-outline"></ion-icon>No clothes found. Try another search.</div>
          }
        </div>
      }
    </ion-content>
  `,
})
export class HomePage {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);
  private readonly auth = inject(AuthService);
  readonly store = inject(StoreService);

  readonly categories = signal<NamedItem[]>([]);
  readonly products = signal<ProductSummary[]>([]);
  readonly categoryId = signal<number | null>(null);
  readonly search = signal('');
  readonly loading = signal(true);
  readonly firstName = computed(() => (this.auth.user()?.name ?? 'there').split(' ')[0]);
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
