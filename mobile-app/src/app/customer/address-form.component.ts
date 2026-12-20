import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { IONIC } from '../core/ionic';
import type { Address } from '../core/models';
import { UiService } from '../core/ui.service';

import { CustomerService } from './customer.service';

/** Inline form for adding a delivery address. Emits the saved address. */
@Component({
  selector: 'app-address-form',
  imports: [FormsModule, ...IONIC],
  template: `
    <form (ngSubmit)="save()" #f="ngForm">
      <ion-list lines="full">
        <ion-item
          ><ion-input
            label="Label (Home, Work…)"
            labelPlacement="stacked"
            name="label"
            [(ngModel)]="form.label"
            required
          ></ion-input
        ></ion-item>
        <ion-item
          ><ion-input
            label="Address"
            labelPlacement="stacked"
            name="line1"
            [(ngModel)]="form.line1"
            required
            minlength="3"
          ></ion-input
        ></ion-item>
        <ion-item
          ><ion-input label="City" labelPlacement="stacked" name="city" [(ngModel)]="form.city"></ion-input
        ></ion-item>
        <ion-item
          ><ion-input
            label="Postal code"
            labelPlacement="stacked"
            name="postalCode"
            [(ngModel)]="form.postalCode"
          ></ion-input
        ></ion-item>
        <ion-item
          ><ion-input
            label="Phone"
            labelPlacement="stacked"
            type="tel"
            name="phone"
            [(ngModel)]="form.phone"
          ></ion-input
        ></ion-item>
      </ion-list>
      <ion-button expand="block" type="submit" class="ion-margin" [disabled]="busy() || !f.valid"
        >Save address</ion-button
      >
    </form>
  `,
})
export class AddressFormComponent {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);

  readonly saved = output<Address>();
  readonly busy = signal(false);
  form = { label: 'Home', line1: '', city: '', postalCode: '', phone: '' };

  save(): void {
    this.busy.set(true);
    const f = this.form;
    this.customer
      .addAddress({
        label: f.label,
        line1: f.line1,
        city: f.city || null,
        postalCode: f.postalCode || null,
        phone: f.phone || null,
      })
      .subscribe({
        next: (address) => {
          this.busy.set(false);
          this.form = { label: 'Home', line1: '', city: '', postalCode: '', phone: '' };
          this.saved.emit(address);
        },
        error: (err) => {
          this.busy.set(false);
          this.ui.error(err);
        },
      });
  }
}
