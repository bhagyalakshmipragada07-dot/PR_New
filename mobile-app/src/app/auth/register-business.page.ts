import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../core/auth.service';
import { IONIC } from '../core/ionic';
import type { NamedItem } from '../core/models';
import { UiService } from '../core/ui.service';
import { CustomerService } from '../customer/customer.service';

@Component({
  selector: 'app-register-business',
  imports: [FormsModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/login"></ion-back-button></ion-buttons>
        <ion-title>Register your business</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <form (ngSubmit)="submit()" #f="ngForm" class="auth-wrap">
        <p class="hint">After you register, the MultiMart team reviews your business. You can add products once it is approved.</p>

        <ion-list lines="full" class="form-list">
          <ion-list-header><ion-label>Business</ion-label></ion-list-header>
          <ion-item>
            <ion-input label="Business name" labelPlacement="stacked" name="businessName" [(ngModel)]="form.businessName" required minlength="2"></ion-input>
          </ion-item>
          <ion-item>
            <ion-select label="Business type" labelPlacement="stacked" name="category" [(ngModel)]="form.businessCategoryId" interface="popover">
              @for (c of categories(); track c.id) { <ion-select-option [value]="c.id">{{ c.name }}</ion-select-option> }
            </ion-select>
          </ion-item>
          <ion-item>
            <ion-textarea label="Description" labelPlacement="stacked" name="description" [(ngModel)]="form.description" [autoGrow]="true"></ion-textarea>
          </ion-item>
          <ion-item>
            <ion-input label="Business phone" labelPlacement="stacked" type="tel" name="businessPhone" [(ngModel)]="form.businessPhone"></ion-input>
          </ion-item>
          <ion-item>
            <ion-input label="Business address" labelPlacement="stacked" name="businessAddress" [(ngModel)]="form.businessAddress"></ion-input>
          </ion-item>

          <ion-list-header><ion-label>Admin account</ion-label></ion-list-header>
          <ion-item>
            <ion-input label="Your name" labelPlacement="stacked" name="name" [(ngModel)]="form.name" required minlength="2"></ion-input>
          </ion-item>
          <ion-item>
            <ion-input label="Email" labelPlacement="stacked" type="email" name="email" [(ngModel)]="form.email" required email></ion-input>
          </ion-item>
          <ion-item>
            <ion-input label="Phone" labelPlacement="stacked" type="tel" name="phone" [(ngModel)]="form.phone"></ion-input>
          </ion-item>
          <ion-item>
            <ion-input label="Password (min 8 characters)" labelPlacement="stacked" type="password" name="password"
              [(ngModel)]="form.password" required minlength="8">
              <ion-input-password-toggle slot="end"></ion-input-password-toggle>
            </ion-input>
          </ion-item>
        </ion-list>
        <ion-button expand="block" type="submit" [disabled]="busy() || !f.valid">Submit for approval</ion-button>
      </form>
    </ion-content>
  `,
})
export class RegisterBusinessPage {
  private readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);

  readonly busy = signal(false);
  readonly categories = signal<NamedItem[]>([]);
  form = {
    businessName: '',
    businessCategoryId: null as number | null,
    description: '',
    businessPhone: '',
    businessAddress: '',
    name: '',
    email: '',
    phone: '',
    password: '',
  };

  constructor() {
    inject(CustomerService).businessCategories().subscribe({ next: (c) => this.categories.set(c), error: (e) => this.ui.error(e) });
  }

  submit(): void {
    this.busy.set(true);
    const f = this.form;
    this.auth
      .registerBusiness({
        name: f.name,
        email: f.email,
        phone: f.phone || undefined,
        password: f.password,
        businessName: f.businessName,
        businessCategoryId: f.businessCategoryId,
        description: f.description || undefined,
        businessPhone: f.businessPhone || undefined,
        businessAddress: f.businessAddress || undefined,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          void this.ui.toast('Registration submitted for approval.');
          void this.auth.goHome();
        },
        error: (err) => {
          this.busy.set(false);
          this.ui.error(err);
        },
      });
  }
}
