import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { IONIC } from '../core/ionic';
import { AccountComponent } from '../shared/account.component';
import type { CategoryApi } from '../shared/category-list.component';
import { CategoryListComponent } from '../shared/category-list.component';

import { SuperAdminService } from './superadmin.service';

@Component({
  selector: 'app-settings',
  imports: [RouterLink, AccountComponent, CategoryListComponent, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>Settings</ion-title></ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-list>
        <ion-item routerLink="/superadmin/settings/audit-logs" detail>
          <ion-icon name="document-text-outline" slot="start"></ion-icon><ion-label>Audit logs</ion-label>
        </ion-item>
      </ion-list>
      <h2 class="section-title">Business types</h2>
      <app-category-list [api]="api"></app-category-list>
      <app-account></app-account>
    </ion-content>
  `,
})
export class SettingsPage {
  private readonly superAdmin = inject(SuperAdminService);
  readonly api: CategoryApi = {
    list: () => this.superAdmin.businessCategories(),
    add: (name) => this.superAdmin.addBusinessCategory(name),
    rename: (id, name) => this.superAdmin.renameBusinessCategory(id, name),
    remove: (id) => this.superAdmin.deleteBusinessCategory(id),
  };
}
