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
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/customer/home"></ion-back-button></ion-buttons>
        <ion-title>{{ product()?.categoryName ?? 'Product' }}</ion-title>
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
        @if (p.media.length > 1) {
          <div class="gallery-count">Swipe to see {{ p.media.length }} pictures and videos</div>
        }

        <div class="detail-sheet">
          @if (p.brand) {
            <p class="brand-name">{{ p.brand }}</p>
          }
          <h1>{{ p.name }}</h1>
          <div class="price-lg">{{ p.price | money }}</div>

          <p>
            @if (p.stock === 0) {
              <span class="stock-line out"><ion-icon name="close-circle-outline"></ion-icon> Out of stock</span>
            } @else if (p.stock <= 5) {
              <span class="stock-line low"
                ><ion-icon name="alert-circle-outline"></ion-icon> Only {{ p.stock }} left</span
              >
            } @else {
              <span class="stock-line"><ion-icon name="checkmark-circle-outline"></ion-icon> In stock</span>
            }
            @if (p.rating) {
              <span class="stars ion-margin-start">
                <ion-icon name="star"></ion-icon> {{ p.rating.toFixed(1) }} ({{ p.reviewCount }})
              </span>
            }
          </p>

          @if (p.description) {
            <p class="description">{{ p.description }}</p>
          }

          @if (p.sizes) {
            <div class="spec">
              <h4>Available sizes</h4>
              <div class="pill-row">
                @for (s of split(p.sizes); track s) {
                  <span class="pill">{{ s }}</span>
                }
              </div>
            </div>
          }
          @if (p.colors) {
            <div class="spec">
              <h4>Colours</h4>
              <div class="pill-row">
                @for (c of split(p.colors); track c) {
                  <span class="pill">{{ c }}</span>
                }
              </div>
            </div>
          }
          @if (p.material) {
            <div class="spec">
              <h4>Material</h4>
              <div class="pill-row">
                <span class="pill">{{ p.material }}</span>
              </div>
            </div>
          }

          <h3 class="section-title" style="padding-left: 0">Reviews</h3>
          <ion-list>
            @for (r of p.reviews; track r.id) {
              <ion-item lines="full">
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
              <p class="muted">No reviews yet. Buy it and be the first to review!</p>
            }
          </ion-list>
        </div>
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>

    @if (product(); as p) {
      @if (p.stock > 0) {
        <ion-footer>
          <div class="buy-bar">
            <div class="qty">
              <ion-button
                fill="clear"
                size="small"
                (click)="changeQty(-1)"
                [disabled]="qty() <= 1"
                aria-label="Decrease"
              >
                <ion-icon slot="icon-only" name="remove-outline"></ion-icon>
              </ion-button>
              <span>{{ qty() }}</span>
              <ion-button
                fill="clear"
                size="small"
                (click)="changeQty(1)"
                [disabled]="qty() >= p.stock"
                aria-label="Increase"
              >
                <ion-icon slot="icon-only" name="add-outline"></ion-icon>
              </ion-button>
            </div>
            <ion-button (click)="addToCart()" [disabled]="busy()">
              <ion-icon name="cart-outline" slot="start"></ion-icon> Add to cart · {{ p.price * qty() | money }}
            </ion-button>
          </div>
        </ion-footer>
      }
    }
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

  /** "S, M, L" -> ["S", "M", "L"] */
  split(value: string): string[] {
    return value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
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
