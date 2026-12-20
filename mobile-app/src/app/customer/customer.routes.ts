import { Component, inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { IonBadge, IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';

import { CustomerService } from './customer.service';

@Component({
  selector: 'app-customer-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonBadge],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="home" href="/customer/home">
          <ion-icon name="home-outline" aria-hidden="true"></ion-icon><ion-label>Home</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="cart" href="/customer/cart">
          <ion-icon name="cart-outline" aria-hidden="true"></ion-icon><ion-label>Cart</ion-label>
          @if (customer.cartCount() > 0) { <ion-badge color="danger">{{ customer.cartCount() }}</ion-badge> }
        </ion-tab-button>
        <ion-tab-button tab="orders" href="/customer/orders">
          <ion-icon name="receipt-outline" aria-hidden="true"></ion-icon><ion-label>My Orders</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="profile" href="/customer/profile">
          <ion-icon name="person-outline" aria-hidden="true"></ion-icon><ion-label>Profile</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class CustomerTabsPage {
  readonly customer = inject(CustomerService);

  constructor() {
    this.customer.loadCart().subscribe({ error: () => undefined });
  }
}

export const routes: Routes = [
  {
    path: '',
    component: CustomerTabsPage,
    children: [
      { path: 'home', loadComponent: () => import('./home.page').then((m) => m.HomePage) },
      { path: 'home/business/:id', loadComponent: () => import('./business.page').then((m) => m.BusinessPage) },
      { path: 'home/product/:id', loadComponent: () => import('./product.page').then((m) => m.ProductPage) },
      { path: 'cart', loadComponent: () => import('./cart.page').then((m) => m.CartPage) },
      { path: 'cart/checkout/:businessId', loadComponent: () => import('./checkout.page').then((m) => m.CheckoutPage) },
      { path: 'orders', loadComponent: () => import('./orders.page').then((m) => m.OrdersPage) },
      { path: 'orders/:id', loadComponent: () => import('./order-detail.page').then((m) => m.OrderDetailPage) },
      { path: 'profile', loadComponent: () => import('./profile.page').then((m) => m.ProfilePage) },
      { path: '', pathMatch: 'full', redirectTo: 'home' },
    ],
  },
];
