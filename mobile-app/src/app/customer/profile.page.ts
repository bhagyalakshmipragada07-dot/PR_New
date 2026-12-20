import { Component, inject, signal } from '@angular/core';

import { IONIC } from '../core/ionic';
import type { Address } from '../core/models';
import { UiService } from '../core/ui.service';
import { AccountComponent } from '../shared/account.component';

import { AddressFormComponent } from './address-form.component';
import { CustomerService } from './customer.service';

@Component({
  selector: 'app-profile',
  imports: [AccountComponent, AddressFormComponent, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>Profile</ion-title></ion-toolbar>
    </ion-header>
    <ion-content>
      <app-account></app-account>

      <ion-list>
        <ion-list-header>
          <ion-label>Delivery addresses</ion-label>
          <ion-button (click)="showForm.set(!showForm())">{{ showForm() ? 'Cancel' : 'Add' }}</ion-button>
        </ion-list-header>
        @if (showForm()) {
          <app-address-form (saved)="onSaved($event)"></app-address-form>
        }
        @for (a of addresses(); track a.id) {
          <ion-item>
            <ion-icon name="location-outline" slot="start"></ion-icon>
            <ion-label class="ion-text-wrap">
              <h3>{{ a.label }}</h3>
              <p>
                {{ a.line1 }}
                @if (a.city) {
                  , {{ a.city }}
                }
                @if (a.postalCode) {
                  {{ a.postalCode }}
                }
              </p>
            </ion-label>
            <ion-button slot="end" fill="clear" color="danger" (click)="remove(a)" aria-label="Delete address">
              <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
            </ion-button>
          </ion-item>
        } @empty {
          <ion-item lines="none"><ion-label class="muted">No saved addresses.</ion-label></ion-item>
        }
      </ion-list>
    </ion-content>
  `,
})
export class ProfilePage {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);

  readonly addresses = signal<Address[]>([]);
  readonly showForm = signal(false);

  ionViewWillEnter(): void {
    this.customer.addresses().subscribe({ next: (a) => this.addresses.set(a), error: (e) => this.ui.error(e) });
  }

  onSaved(address: Address): void {
    this.addresses.update((list) => [...list, address]);
    this.showForm.set(false);
  }

  async remove(address: Address): Promise<void> {
    if (!(await this.ui.confirm('Delete address?', `${address.label}: ${address.line1}`, 'Delete', true))) return;
    this.customer.deleteAddress(address.id).subscribe({
      next: () => this.addresses.update((list) => list.filter((a) => a.id !== address.id)),
      error: (e) => this.ui.error(e),
    });
  }
}
