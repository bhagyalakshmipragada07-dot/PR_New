import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { statusColor } from '../core/api';
import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import type { MyBusiness, NamedItem } from '../core/models';
import { UiService } from '../core/ui.service';
import { CustomerService } from '../customer/customer.service';

import type { BusinessInput } from './admin.service';
import { AdminService } from './admin.service';

@Component({
  selector: 'app-business-profile',
  imports: [FormsModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/admin/more"></ion-back-button></ion-buttons>
        <ion-title>Business profile</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (business(); as b) {
        <ion-item>
          <ion-label>Status</ion-label>
          <ion-badge slot="end" [color]="color(b.status)">{{ b.status }}</ion-badge>
        </ion-item>
        <form (ngSubmit)="save()" #f="ngForm">
          <ion-list lines="full">
            <ion-item><ion-input label="Business name" labelPlacement="stacked" name="name" [(ngModel)]="form.name" required minlength="2"></ion-input></ion-item>
            <ion-item>
              <ion-select label="Business type" labelPlacement="stacked" name="cat" [(ngModel)]="form.businessCategoryId" interface="popover">
                @for (c of categories(); track c.id) { <ion-select-option [value]="c.id">{{ c.name }}</ion-select-option> }
              </ion-select>
            </ion-item>
            <ion-item><ion-textarea label="Description" labelPlacement="stacked" name="description" [(ngModel)]="form.description" [autoGrow]="true"></ion-textarea></ion-item>
            <ion-item><ion-input label="Phone" labelPlacement="stacked" type="tel" name="phone" [(ngModel)]="form.phone"></ion-input></ion-item>
            <ion-item><ion-input label="Address" labelPlacement="stacked" name="address" [(ngModel)]="form.address"></ion-input></ion-item>
          </ion-list>
          <ion-button expand="block" type="submit" class="ion-margin" [disabled]="busy() || !f.valid">Save</ion-button>
        </form>
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>
  `,
})
export class BusinessProfilePage {
  private readonly admin = inject(AdminService);
  private readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);

  readonly business = signal<MyBusiness | null>(null);
  readonly categories = signal<NamedItem[]>([]);
  readonly busy = signal(false);
  readonly color = statusColor;
  form: BusinessInput = { name: '' };

  constructor() {
    inject(CustomerService).businessCategories().subscribe({ next: (c) => this.categories.set(c) });
    this.admin.myBusiness().subscribe({ next: (b) => this.fill(b), error: (e) => this.ui.error(e) });
  }

  private fill(b: MyBusiness): void {
    this.form = { name: b.name, description: b.description, phone: b.phone, address: b.address, businessCategoryId: b.businessCategoryId };
    this.business.set(b);
  }

  save(): void {
    this.busy.set(true);
    this.admin.updateBusiness(this.form).subscribe({
      next: (b) => {
        this.busy.set(false);
        this.fill(b);
        this.auth.reloadUser().subscribe();
        void this.ui.toast('Business profile saved.');
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }
}
