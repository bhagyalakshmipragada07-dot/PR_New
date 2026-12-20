import { Component } from '@angular/core';
import type { Routes } from '@angular/router';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';

@Component({
  selector: 'app-admin-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="dashboard" href="/admin/dashboard">
          <ion-icon name="grid-outline" aria-hidden="true"></ion-icon><ion-label>Dashboard</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="products" href="/admin/products">
          <ion-icon name="cube-outline" aria-hidden="true"></ion-icon><ion-label>Products</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="orders" href="/admin/orders">
          <ion-icon name="receipt-outline" aria-hidden="true"></ion-icon><ion-label>Orders</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="customers" href="/admin/customers">
          <ion-icon name="people-outline" aria-hidden="true"></ion-icon><ion-label>Customers</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="more" href="/admin/more">
          <ion-icon name="ellipsis-horizontal-outline" aria-hidden="true"></ion-icon><ion-label>More</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class AdminTabsPage {}

export const routes: Routes = [
  {
    path: '',
    component: AdminTabsPage,
    children: [
      { path: 'dashboard', loadComponent: () => import('./dashboard.page').then((m) => m.AdminDashboardPage) },
      { path: 'products', loadComponent: () => import('./products.page').then((m) => m.AdminProductsPage) },
      { path: 'products/:id', loadComponent: () => import('./product-form.page').then((m) => m.ProductFormPage) },
      { path: 'orders', loadComponent: () => import('./orders.page').then((m) => m.AdminOrdersPage) },
      { path: 'orders/:id', loadComponent: () => import('./order-detail.page').then((m) => m.AdminOrderDetailPage) },
      { path: 'more', loadComponent: () => import('./more.page').then((m) => m.AdminMorePage) },
      { path: 'customers', loadComponent: () => import('./customers.page').then((m) => m.AdminCustomersPage) },
      { path: 'more/categories', loadComponent: () => import('./categories.page').then((m) => m.AdminCategoriesPage) },
      { path: 'more/reports', loadComponent: () => import('./reports.page').then((m) => m.AdminReportsPage) },
      {
        path: 'more/business',
        loadComponent: () => import('./business-profile.page').then((m) => m.BusinessProfilePage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
];
