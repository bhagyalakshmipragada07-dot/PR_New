import { Component } from '@angular/core';
import type { Routes } from '@angular/router';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';

@Component({
  selector: 'app-superadmin-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="dashboard" href="/superadmin/dashboard">
          <ion-icon name="grid-outline" aria-hidden="true"></ion-icon><ion-label>Dashboard</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="businesses" href="/superadmin/businesses">
          <ion-icon name="business-outline" aria-hidden="true"></ion-icon><ion-label>Businesses</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="users" href="/superadmin/users">
          <ion-icon name="people-outline" aria-hidden="true"></ion-icon><ion-label>Users</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="settings" href="/superadmin/settings">
          <ion-icon name="settings-outline" aria-hidden="true"></ion-icon><ion-label>Settings</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class SuperAdminTabsPage {}

export const routes: Routes = [
  {
    path: '',
    component: SuperAdminTabsPage,
    children: [
      { path: 'dashboard', loadComponent: () => import('./dashboard.page').then((m) => m.PlatformDashboardPage) },
      { path: 'businesses', loadComponent: () => import('./businesses.page').then((m) => m.BusinessesPage) },
      { path: 'businesses/new', loadComponent: () => import('./create-business.page').then((m) => m.CreateBusinessPage) },
      { path: 'businesses/:id', loadComponent: () => import('./business-detail.page').then((m) => m.BusinessDetailPage) },
      { path: 'users', loadComponent: () => import('./users.page').then((m) => m.UsersPage) },
      { path: 'settings', loadComponent: () => import('./settings.page').then((m) => m.SettingsPage) },
      { path: 'settings/audit-logs', loadComponent: () => import('./audit-logs.page').then((m) => m.AuditLogsPage) },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
];
