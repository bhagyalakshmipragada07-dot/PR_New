import { Component, inject, input, signal, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

import { imageUrl } from '../core/api';
import { MoneyPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { AdminProduct } from '../core/models';
import { UiService } from '../core/ui.service';

import { AdminService } from './admin.service';

@Component({
  selector: 'app-admin-products',
  imports: [RouterLink, MoneyPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>Products & Inventory</ion-title></ion-toolbar>
      <ion-toolbar>
        <ion-searchbar placeholder="Search products" [debounce]="350" (ionInput)="onSearch($event)"></ion-searchbar>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment [value]="lowOnly() ? 'low' : 'all'" (ionChange)="setLow($event.detail.value === 'low')">
          <ion-segment-button value="all"><ion-label>All</ion-label></ion-segment-button>
          <ion-segment-button value="low"><ion-label>Low stock</ion-label></ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"
        ><ion-refresher-content></ion-refresher-content
      ></ion-refresher>
      <ion-list>
        @for (p of products(); track p.id) {
          <ion-item-sliding>
            <ion-item [routerLink]="['/admin/products', p.id]" detail>
              <ion-thumbnail slot="start"><img [src]="img(firstImage(p))" [alt]="p.name" /></ion-thumbnail>
              <ion-label>
                <h2>
                  {{ p.name }}
                  @if (!p.isActive) {
                    <ion-badge color="medium">Hidden</ion-badge>
                  }
                </h2>
                <p>
                  {{ p.price | money }}
                  @if (p.categoryName) {
                    · {{ p.categoryName }}
                  }
                </p>
                <p>
                  <ion-text [color]="p.stock <= 5 ? 'danger' : 'medium'">Stock: {{ p.stock }}</ion-text>
                </p>
              </ion-label>
            </ion-item>
            <ion-item-options side="end">
              <ion-item-option (click)="editStock(p)">Stock</ion-item-option>
            </ion-item-options>
          </ion-item-sliding>
        } @empty {
          <div class="empty">
            <ion-icon name="cube-outline"></ion-icon
            >{{ lowOnly() ? 'No low-stock products.' : 'No products yet. Tap + to add one.' }}
          </div>
        }
      </ion-list>

      <ion-fab slot="fixed" vertical="bottom" horizontal="end">
        <ion-fab-button routerLink="/admin/products/new" aria-label="Add product"
          ><ion-icon name="add-outline"></ion-icon
        ></ion-fab-button>
      </ion-fab>
    </ion-content>
  `,
})
export class AdminProductsPage implements OnInit {
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);

  /** Set from the dashboard link (?lowStock=true). */
  readonly lowStock = input<string>();
  readonly products = signal<AdminProduct[]>([]);
  readonly lowOnly = signal(false);
  readonly img = imageUrl;

  firstImage(p: AdminProduct): string | undefined {
    return p.media.find((m) => m.type === 'Image')?.url;
  }
  private search = '';

  ngOnInit(): void {
    this.lowOnly.set(this.lowStock() === 'true');
  }

  ionViewWillEnter(): void {
    this.load();
  }

  load(event?: Event): void {
    this.admin.products(this.search, this.lowOnly()).subscribe({
      next: (p) => {
        this.products.set(p);
        if (event) completeRefresh(event);
      },
      error: (e) => {
        if (event) completeRefresh(event);
        this.ui.error(e);
      },
    });
  }

  onSearch(event: Event): void {
    this.search = ((event.target as HTMLIonSearchbarElement).value ?? '').trim();
    this.load();
  }

  setLow(low: boolean): void {
    this.lowOnly.set(low);
    this.load();
  }

  async editStock(p: AdminProduct): Promise<void> {
    const value = await this.ui.prompt(`Stock for ${p.name}`, {
      label: 'Quantity in stock',
      type: 'number',
      value: String(p.stock),
    });
    if (value === null) return;
    const stock = Number(value);
    if (!Number.isInteger(stock) || stock < 0) {
      void this.ui.toast('Stock must be a whole number of 0 or more.', 'danger');
      return;
    }
    this.admin.setStock(p.id, stock).subscribe({
      next: (updated) => this.products.update((list) => list.map((x) => (x.id === updated.id ? updated : x))),
      error: (e) => this.ui.error(e),
    });
  }
}
