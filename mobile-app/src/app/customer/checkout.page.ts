import { Component, computed, inject, input, signal, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { MoneyPipe } from '../core/format';
import { IONIC } from '../core/ionic';
import type { Address } from '../core/models';
import { UiService } from '../core/ui.service';

import { AddressFormComponent } from './address-form.component';
import { CustomerService } from './customer.service';

@Component({
  selector: 'app-checkout',
  imports: [FormsModule, MoneyPipe, AddressFormComponent, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/customer/cart"></ion-back-button></ion-buttons>
        <ion-title>Checkout</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (cart(); as c) {
        <ion-list>
          <ion-list-header
            ><ion-label>Order from {{ c.businessName }}</ion-label></ion-list-header
          >
          @for (item of c.items; track item.id) {
            <ion-item>
              <ion-label>{{ item.quantity }} × {{ item.productName }}</ion-label>
              <ion-note slot="end">{{ item.lineTotal | money }}</ion-note>
            </ion-item>
          }
          <div class="total-row">
            <span>Total</span><span>{{ c.subtotal | money }}</span>
          </div>
        </ion-list>

        <ion-list>
          <ion-list-header>
            <ion-label>Delivery address</ion-label>
            <ion-button (click)="showForm.set(!showForm())">{{ showForm() ? 'Cancel' : 'Add new' }}</ion-button>
          </ion-list-header>
          @if (showForm()) {
            <app-address-form (saved)="onAddressSaved($event)"></app-address-form>
          }
          <ion-radio-group [value]="addressId()" (ionChange)="addressId.set($event.detail.value)">
            @for (a of addresses(); track a.id) {
              <ion-item>
                <ion-radio [value]="a.id" labelPlacement="end" justify="start">
                  <strong>{{ a.label }}</strong> — {{ a.line1 }}
                  @if (a.city) {
                    , {{ a.city }}
                  }
                </ion-radio>
              </ion-item>
            } @empty {
              @if (!showForm()) {
                <ion-item lines="none"
                  ><ion-label class="muted">Add a delivery address to continue.</ion-label></ion-item
                >
              }
            }
          </ion-radio-group>
        </ion-list>

        <ion-list>
          <ion-list-header><ion-label>Payment</ion-label></ion-list-header>
          <ion-item>
            <ion-icon name="wallet-outline" slot="start"></ion-icon>
            <ion-label
              >Cash on Delivery
              <p>Pay when your order arrives.</p></ion-label
            >
            <ion-icon name="checkmark-circle-outline" color="success" slot="end"></ion-icon>
          </ion-item>
        </ion-list>

        <ion-button expand="block" class="ion-margin" (click)="placeOrder()" [disabled]="busy() || !addressId()">
          Place order · {{ c.subtotal | money }}
        </ion-button>
      } @else {
        <div class="empty"><ion-icon name="cart-outline"></ion-icon>This cart is empty.</div>
      }
    </ion-content>
  `,
})
export class CheckoutPage implements OnInit {
  private readonly customer = inject(CustomerService);
  private readonly ui = inject(UiService);
  private readonly router = inject(Router);

  readonly businessId = input.required<string>();
  readonly cart = computed(() => this.customer.carts().find((c) => c.businessId === Number(this.businessId())) ?? null);
  readonly addresses = signal<Address[]>([]);
  readonly addressId = signal<number | null>(null);
  readonly showForm = signal(false);
  readonly busy = signal(false);

  ngOnInit(): void {
    this.customer.loadCart().subscribe({ error: (e) => this.ui.error(e) });
    this.customer.addresses().subscribe({
      next: (list) => {
        this.addresses.set(list);
        this.addressId.set(list[0]?.id ?? null);
        this.showForm.set(list.length === 0);
      },
      error: (e) => this.ui.error(e),
    });
  }

  onAddressSaved(address: Address): void {
    this.addresses.update((list) => [...list, address]);
    this.addressId.set(address.id);
    this.showForm.set(false);
  }

  placeOrder(): void {
    const addressId = this.addressId();
    if (!addressId) return;
    this.busy.set(true);
    this.customer.placeOrder(Number(this.businessId()), addressId).subscribe({
      next: (order) => {
        this.busy.set(false);
        this.customer.loadCart().subscribe();
        void this.ui.toast('Order placed!');
        void this.router.navigateByUrl(`/customer/orders/${order.id}`, { replaceUrl: true });
      },
      error: (err) => {
        this.busy.set(false);
        this.ui.error(err);
        this.customer.loadCart().subscribe();
      },
    });
  }
}
