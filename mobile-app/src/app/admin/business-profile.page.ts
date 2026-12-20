import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import type { MyBusiness } from '../core/models';
import { StoreService } from '../core/store.service';
import { UiService } from '../core/ui.service';

import type { BusinessInput } from './admin.service';
import { AdminService } from './admin.service';

/** App settings: the admin can rename the app/store and edit its contact details. */
@Component({
  selector: 'app-business-profile',
  imports: [FormsModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/admin/more"></ion-back-button></ion-buttons>
        <ion-title>App settings</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (business()) {
        <form (ngSubmit)="save()" #f="ngForm">
          <ion-list lines="full">
            <ion-item>
              <ion-input
                label="App name"
                labelPlacement="stacked"
                name="name"
                helperText="Shown on the sign-in screen, the shop and the browser tab."
                [(ngModel)]="form.name"
                required
                minlength="2"
                maxlength="150"
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-textarea
                label="Tagline / description"
                labelPlacement="stacked"
                name="description"
                [(ngModel)]="form.description"
                [autoGrow]="true"
              ></ion-textarea>
            </ion-item>
            <ion-item
              ><ion-input
                label="Store phone"
                labelPlacement="stacked"
                type="tel"
                name="phone"
                [(ngModel)]="form.phone"
              ></ion-input
            ></ion-item>
            <ion-item
              ><ion-input
                label="Store address"
                labelPlacement="stacked"
                name="address"
                [(ngModel)]="form.address"
              ></ion-input
            ></ion-item>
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
  private readonly store = inject(StoreService);
  private readonly ui = inject(UiService);

  readonly business = signal<MyBusiness | null>(null);
  readonly busy = signal(false);
  form: BusinessInput = { name: '' };

  constructor() {
    this.admin.myBusiness().subscribe({ next: (b) => this.fill(b), error: (e) => this.ui.error(e) });
  }

  private fill(b: MyBusiness): void {
    this.form = {
      name: b.name,
      description: b.description,
      phone: b.phone,
      address: b.address,
      businessCategoryId: b.businessCategoryId,
    };
    this.business.set(b);
  }

  save(): void {
    this.busy.set(true);
    this.admin.updateBusiness(this.form).subscribe({
      next: (b) => {
        this.busy.set(false);
        this.fill(b);
        this.store.set(b.name, b.description ?? null);
        this.auth.reloadUser().subscribe();
        void this.ui.toast('Saved. The app name is updated everywhere.');
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }
}
