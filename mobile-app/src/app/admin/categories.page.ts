import { Component, inject } from '@angular/core';

import { IONIC } from '../core/ionic';
import type { CategoryApi } from '../shared/category-list.component';
import { CategoryListComponent } from '../shared/category-list.component';

import { AdminService } from './admin.service';

@Component({
  selector: 'app-admin-categories',
  imports: [CategoryListComponent, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/admin/more"></ion-back-button></ion-buttons>
        <ion-title>Product categories</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <p class="ion-padding-horizontal muted">
        Deleting a category keeps its products; they just become uncategorized.
      </p>
      <app-category-list [api]="api"></app-category-list>
    </ion-content>
  `,
})
export class AdminCategoriesPage {
  private readonly admin = inject(AdminService);
  readonly api: CategoryApi = {
    list: () => this.admin.categories(),
    add: (name) => this.admin.addCategory(name),
    rename: (id, name) => this.admin.renameCategory(id, name),
    remove: (id) => this.admin.deleteCategory(id),
  };
}
