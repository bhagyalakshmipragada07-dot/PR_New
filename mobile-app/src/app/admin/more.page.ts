import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { IONIC } from '../core/ionic';
import { AccountComponent } from '../shared/account.component';

@Component({
  selector: 'app-admin-more',
  imports: [RouterLink, AccountComponent, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>More</ion-title></ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-list>
        <ion-list-header><ion-label>Business</ion-label></ion-list-header>
        <ion-item routerLink="/admin/more/reports" detail>
          <ion-icon name="bar-chart-outline" slot="start"></ion-icon><ion-label>Sales reports</ion-label>
        </ion-item>
        <ion-item routerLink="/admin/more/customers" detail>
          <ion-icon name="people-outline" slot="start"></ion-icon><ion-label>Customers</ion-label>
        </ion-item>
        <ion-item routerLink="/admin/more/categories" detail>
          <ion-icon name="pricetags-outline" slot="start"></ion-icon><ion-label>Product categories</ion-label>
        </ion-item>
        <ion-item routerLink="/admin/more/business" detail>
          <ion-icon name="storefront-outline" slot="start"></ion-icon><ion-label>Business profile</ion-label>
        </ion-item>
      </ion-list>
      <app-account></app-account>
    </ion-content>
  `,
})
export class AdminMorePage {}
