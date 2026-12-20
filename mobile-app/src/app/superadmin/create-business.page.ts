import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { IONIC } from '../core/ionic';
import type { NamedItem } from '../core/models';
import { UiService } from '../core/ui.service';

import type { CreateBusinessInput } from './superadmin.service';
import { SuperAdminService } from './superadmin.service';

@Component({
  selector: 'app-create-business',
  imports: [FormsModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/superadmin/businesses"></ion-back-button></ion-buttons>
        <ion-title>Create business</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <p class="ion-padding-horizontal muted">Businesses created here are active immediately. Share the admin's email and password with them securely.</p>
      <form (ngSubmit)="save()" #f="ngForm">
        <ion-list lines="full">
          <ion-list-header><ion-label>Business</ion-label></ion-list-header>
          <ion-item><ion-input label="Business name" labelPlacement="stacked" name="businessName" [(ngModel)]="form.businessName" required minlength="2"></ion-input></ion-item>
          <ion-item>
            <ion-select label="Business type" labelPlacement="stacked" name="cat" [(ngModel)]="form.businessCategoryId" interface="popover">
              @for (c of categories(); track c.id) { <ion-select-option [value]="c.id">{{ c.name }}</ion-select-option> }
            </ion-select>
          </ion-item>
          <ion-item><ion-textarea label="Description" labelPlacement="stacked" name="description" [(ngModel)]="form.description" [autoGrow]="true"></ion-textarea></ion-item>
          <ion-item><ion-input label="Phone" labelPlacement="stacked" type="tel" name="phone" [(ngModel)]="form.phone"></ion-input></ion-item>
          <ion-item><ion-input label="Address" labelPlacement="stacked" name="address" [(ngModel)]="form.address"></ion-input></ion-item>

          <ion-list-header><ion-label>Business admin account</ion-label></ion-list-header>
          <ion-item><ion-input label="Admin name" labelPlacement="stacked" name="adminName" [(ngModel)]="form.adminName" required minlength="2"></ion-input></ion-item>
          <ion-item><ion-input label="Admin email" labelPlacement="stacked" type="email" name="adminEmail" [(ngModel)]="form.adminEmail" required email></ion-input></ion-item>
          <ion-item><ion-input label="Admin phone" labelPlacement="stacked" type="tel" name="adminPhone" [(ngModel)]="form.adminPhone"></ion-input></ion-item>
          <ion-item>
            <ion-input label="Temporary password (min 8)" labelPlacement="stacked" type="password" name="adminPassword"
              [(ngModel)]="form.adminPassword" required minlength="8">
              <ion-input-password-toggle slot="end"></ion-input-password-toggle>
            </ion-input>
          </ion-item>
        </ion-list>
        <ion-button expand="block" type="submit" class="ion-margin" [disabled]="busy() || !f.valid">Create business</ion-button>
      </form>
    </ion-content>
  `,
})
export class CreateBusinessPage {
  private readonly api = inject(SuperAdminService);
  private readonly ui = inject(UiService);
  private readonly router = inject(Router);

  readonly categories = signal<NamedItem[]>([]);
  readonly busy = signal(false);
  form: CreateBusinessInput = { adminName: '', adminEmail: '', adminPassword: '', businessName: '', businessCategoryId: null };

  constructor() {
    this.api.businessCategories().subscribe({ next: (c) => this.categories.set(c) });
  }

  save(): void {
    this.busy.set(true);
    this.api.createBusiness(this.form).subscribe({
      next: (d) => {
        this.busy.set(false);
        void this.ui.toast(`${d.business.name} created.`);
        void this.router.navigateByUrl(`/superadmin/businesses/${d.business.id}`, { replaceUrl: true });
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }
}
