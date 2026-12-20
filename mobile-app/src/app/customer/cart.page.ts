import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { imageUrl } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { CartItem } from '../core/models';
import { UiService } from '../core/ui.service';

import { CustomerService } from './customer.service';

@Component({
  selector: 'app-cart',
  imports: [RouterLink, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>Cart</ion-title></ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"
        ><ion-refresher-content></ion-refresher-content
      ></ion-refresher>

      @for (cart of customer.carts(); track cart.id) {
        <ion-list>
          <ion-list-header
            ><ion-label
              ><ion-icon name="storefront-outline"></ion-icon> {{ cart.businessName }}</ion-label
            ></ion-list-header
          >
          @for (item of cart.items; track item.id) {
            <ion-item>
              <ion-thumbnail slot="start"><img [src]="img(item.imageUrl)" [alt]="item.productName" /></ion-thumbnail>
              <ion-label>
                <h3>{{ item.productName }}</h3>
                <p>{{ item.price | money }} each</p>
                <div class="qty">
                  <ion-button fill="clear" size="small" (click)="setQty(item, item.quantity - 1)" aria-label="Decrease">
                    <ion-icon
                      slot="icon-only"
                      [name]="item.quantity === 1 ? 'trash-outline' : 'remove-outline'"
                    ></ion-icon>
                  </ion-button>
                  <span>{{ item.quantity }}</span>
                  <ion-button
                    fill="clear"
                    size="small"
                    (click)="setQty(item, item.quantity + 1)"
                    [disabled]="item.quantity >= item.stock"
                    aria-label="Increase"
                  >
                    <ion-icon slot="icon-only" name="add-outline"></ion-icon>
                  </ion-button>
                </div>
              </ion-label>
              <ion-note slot="end">{{ item.lineTotal | money }}</ion-note>
            </ion-item>
          }
          <div class="total-row">
            <span>Subtotal</span><span>{{ cart.subtotal | money }}</span>
          </div>
          <ion-button
            expand="block"
            class="ion-margin-horizontal"
            [routerLink]="['/customer/cart/checkout', cart.businessId]"
          >
            Checkout
          </ion-button>
        </ion-list>
      } @empty {
        <div class="empty">
          <ion-icon name="cart-outline"></ion-icon>
          Your cart is empty.
          <p><ion-button fill="outline" routerLink="/customer/home">Browse clothes</ion-button></p>
        </div>
      }
    </ion-content>
  `,
})
export class CartPage {
  readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);
  readonly img = imageUrl;

  ionViewWillEnter(): void {
    this.load();
  }

  load(event?: Event): void {
    this.customer.loadCart().subscribe({
      next: () => event && completeRefresh(event),
      error: (err) => {
        if (event) completeRefresh(event);
        this.ui.error(err);
      },
    });
  }

  setQty(item: CartItem, quantity: number): void {
    const request =
      quantity <= 0 ? this.customer.removeCartItem(item.id) : this.customer.updateCartItem(item.id, quantity);
    request.subscribe({ error: (err) => this.ui.error(err) });
  }
}
