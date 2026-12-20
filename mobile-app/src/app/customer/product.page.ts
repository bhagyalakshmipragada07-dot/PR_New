import { DatePipe } from '@angular/common';
import { Component, inject, input, signal, type OnInit } from '@angular/core';
import { Router } from '@angular/router';

import { imageUrl } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC } from '../core/ionic';
import type { ProductDetail } from '../core/models';
import { UiService } from '../core/ui.service';

import { CustomerService } from './customer.service';

@Component({
  selector: 'app-product',
  imports: [MoneyPipe, DatePipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/customer/home"></ion-back-button></ion-buttons>
        <ion-title>{{ product()?.name ?? 'Product' }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (product(); as p) {
        <div class="gallery">
          @for (m of p.media; track m.id) {
            @if (m.type === 'Video') {
              <video [src]="img(m.url)" controls playsinline preload="metadata"></video>
            } @else {
              <img [src]="img(m.url)" [alt]="p.name" />
            }
          } @empty {
            <img [src]="img(null)" [alt]="p.name" />
          }
        </div>

        <div class="ion-padding">
          <h1>{{ p.name }}</h1>
          <p class="muted">
            {{ p.brand ?? '' }}
            @if (p.brand && p.categoryName) {
              ·
            }
            {{ p.categoryName ?? '' }}
          </p>
          <div class="price-lg">{{ p.price | money }}</div>
          @if (p.rating) {
            <p class="stars">
              <ion-icon name="star"></ion-icon> {{ p.rating.toFixed(1) }} · {{ p.reviewCount }} review(s)
            </p>
          }
          <p>
            @if (p.stock > 0) {
              <ion-text color="success">In stock ({{ p.stock }})</ion-text>
            } @else {
              <ion-text color="danger">Out of stock</ion-text>
            }
          </p>
          @if (p.description) {
            <p>{{ p.description }}</p>
          }
          <ion-list lines="none" class="details">
            @if (p.sizes) {
              <ion-item
                ><ion-label>Sizes</ion-label><ion-note slot="end">{{ p.sizes }}</ion-note></ion-item
              >
            }
            @if (p.colors) {
              <ion-item
                ><ion-label>Colours</ion-label><ion-note slot="end">{{ p.colors }}</ion-note></ion-item
              >
            }
            @if (p.material) {
              <ion-item
                ><ion-label>Material</ion-label><ion-note slot="end">{{ p.material }}</ion-note></ion-item
              >
            }
          </ion-list>

          @if (p.stock > 0) {
            <div class="qty">
              <ion-button
                fill="outline"
                size="small"
                (click)="changeQty(-1)"
                [disabled]="qty() <= 1"
                aria-label="Decrease"
              >
                <ion-icon slot="icon-only" name="remove-outline"></ion-icon>
              </ion-button>
              <span>{{ qty() }}</span>
              <ion-button
                fill="outline"
                size="small"
                (click)="changeQty(1)"
                [disabled]="qty() >= p.stock"
                aria-label="Increase"
              >
                <ion-icon slot="icon-only" name="add-outline"></ion-icon>
              </ion-button>
            </div>
            <ion-button expand="block" class="ion-margin-top" (click)="addToCart()" [disabled]="busy()">
              <ion-icon name="cart-outline" slot="start"></ion-icon> Add to cart
            </ion-button>
          }
        </div>

        <ion-list>
          <ion-list-header><ion-label>Reviews</ion-label></ion-list-header>
          @for (r of p.reviews; track r.id) {
            <ion-item>
              <ion-label class="ion-text-wrap">
                <h3>
                  {{ r.userName }}
                  <span class="stars">
                    @for (s of stars(r.rating); track $index) {
                      <ion-icon name="star"></ion-icon>
                    }
                  </span>
                </h3>
                @if (r.comment) {
                  <p>{{ r.comment }}</p>
                }
                <p class="muted">{{ r.createdAt | date: 'mediumDate' }}</p>
              </ion-label>
            </ion-item>
          } @empty {
            <ion-item lines="none"><ion-label class="muted">No reviews yet.</ion-label></ion-item>
          }
        </ion-list>
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>
  `,
})
export class ProductPage implements OnInit {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  readonly product = signal<ProductDetail | null>(null);
  readonly qty = signal(1);
  readonly busy = signal(false);
  readonly img = imageUrl;

  ngOnInit(): void {
    this.customer
      .product(Number(this.id()))
      .subscribe({ next: (p) => this.product.set(p), error: (e) => this.ui.error(e) });
  }

  stars(n: number): number[] {
    return Array.from({ length: n });
  }

  changeQty(delta: number): void {
    this.qty.update((q) => Math.max(1, q + delta));
  }

  addToCart(): void {
    const p = this.product();
    if (!p) return;
    this.busy.set(true);
    this.customer.addToCart(p.id, this.qty()).subscribe({
      next: async () => {
        this.busy.set(false);
        const goToCart = await this.ui.confirm('Added to cart', `${this.qty()} × ${p.name} added.`, 'View cart');
        if (goToCart) void this.router.navigateByUrl('/customer/cart');
      },
      error: (err) => {
        this.busy.set(false);
        this.ui.error(err);
      },
    });
  }
}
