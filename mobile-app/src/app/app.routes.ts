import type { Routes } from '@angular/router';

import { approvedCustomerGuard, guestGuard, roleGuard } from './core/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'waiting',
    canActivate: [roleGuard('Customer')],
    loadComponent: () => import('./auth/waiting.page').then((m) => m.WaitingPage),
  },
  {
    path: 'customer',
    canActivate: [roleGuard('Customer'), approvedCustomerGuard],
    loadChildren: () => import('./customer/customer.routes').then((m) => m.routes),
  },
  {
    path: 'admin',
    canActivate: [roleGuard('BusinessAdmin')],
    loadChildren: () => import('./admin/admin.routes').then((m) => m.routes),
  },
  { path: '**', redirectTo: 'login' },
];
