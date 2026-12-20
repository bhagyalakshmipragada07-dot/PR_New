import type { Routes } from '@angular/router';

import { guestGuard, roleGuard } from './core/guards';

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
    path: 'register-business',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/register-business.page').then((m) => m.RegisterBusinessPage),
  },
  {
    path: 'customer',
    canActivate: [roleGuard('Customer')],
    loadChildren: () => import('./customer/customer.routes').then((m) => m.routes),
  },
  {
    path: 'admin',
    canActivate: [roleGuard('BusinessAdmin')],
    loadChildren: () => import('./admin/admin.routes').then((m) => m.routes),
  },
  {
    path: 'superadmin',
    canActivate: [roleGuard('SuperAdmin')],
    loadChildren: () => import('./superadmin/superadmin.routes').then((m) => m.routes),
  },
  { path: '**', redirectTo: 'login' },
];
