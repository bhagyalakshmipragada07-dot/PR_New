import { Component, computed, inject, input, signal, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { imageUrl } from '../core/api';
import { IONIC } from '../core/ionic';
import type { AdminProduct, NamedItem, ProductMedia } from '../core/models';
import { UiService } from '../core/ui.service';

import type { ProductInput } from './admin.service';
import { AdminService } from './admin.service';

@Component({
  selector: 'app-product-form',
  imports: [FormsModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/admin/products"></ion-back-button></ion-buttons>
        <ion-title>{{ isNew() ? 'New product' : 'Edit product' }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (ready()) {
        <form (ngSubmit)="save()" #f="ngForm">
          <ion-list lines="full">
            <ion-item
              ><ion-input label="Name" labelPlacement="stacked" name="name" [(ngModel)]="form.name" required></ion-input
            ></ion-item>
            <ion-item>
              <ion-textarea
                label="Description"
                labelPlacement="stacked"
                name="description"
                [(ngModel)]="form.description"
                [autoGrow]="true"
              ></ion-textarea>
            </ion-item>
            <ion-item>
              <ion-input
                label="Price (₹)"
                labelPlacement="stacked"
                type="number"
                inputmode="decimal"
                min="0"
                name="price"
                [(ngModel)]="form.price"
                required
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-input
                label="Stock"
                labelPlacement="stacked"
                type="number"
                inputmode="numeric"
                min="0"
                name="stock"
                [(ngModel)]="form.stock"
                required
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-select
                label="Category"
                labelPlacement="stacked"
                name="categoryId"
                [(ngModel)]="form.categoryId"
                interface="popover"
                placeholder="None"
              >
                <ion-select-option [value]="null">None</ion-select-option>
                @for (c of categories(); track c.id) {
                  <ion-select-option [value]="c.id">{{ c.name }}</ion-select-option>
                }
              </ion-select>
            </ion-item>
            <ion-item
              ><ion-input
                label="Brand"
                labelPlacement="stacked"
                name="brand"
                [(ngModel)]="form.brand"
                maxlength="100"
              ></ion-input
            ></ion-item>
            <ion-item>
              <ion-input
                label="Sizes (comma separated)"
                labelPlacement="stacked"
                name="sizes"
                placeholder="S, M, L, XL"
                [(ngModel)]="form.sizes"
                maxlength="200"
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-input
                label="Colours (comma separated)"
                labelPlacement="stacked"
                name="colors"
                placeholder="Black, White"
                [(ngModel)]="form.colors"
                maxlength="200"
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-input
                label="Material"
                labelPlacement="stacked"
                name="material"
                placeholder="Cotton"
                [(ngModel)]="form.material"
                maxlength="100"
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-toggle name="isActive" [(ngModel)]="form.isActive">Visible to customers</ion-toggle>
            </ion-item>
          </ion-list>
          <ion-button expand="block" type="submit" class="ion-margin" [disabled]="busy() || !f.valid">
            {{ isNew() ? 'Create product' : 'Save changes' }}
          </ion-button>
        </form>

        @if (isNew()) {
          <p class="muted ion-margin-horizontal">Save the product first, then add pictures and videos.</p>
        } @else {
          <h2 class="section-title">Pictures and videos</h2>
          <div class="thumbs">
            @for (m of media(); track m.id) {
              <div class="thumb">
                @if (m.type === 'Video') {
                  <video [src]="img(m.url)" controls preload="metadata"></video>
                } @else {
                  <img [src]="img(m.url)" alt="Product picture" />
                }
                <ion-button size="small" color="danger" shape="round" (click)="removeMedia(m)" aria-label="Delete">
                  <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
                </ion-button>
              </div>
            }
          </div>
          <input #photo type="file" accept="image/jpeg,image/png,image/webp" hidden (change)="upload($event)" />
          <input #video type="file" accept="video/mp4,video/quicktime,video/webm" hidden (change)="upload($event)" />
          <div class="ion-margin-horizontal">
            <ion-button fill="outline" (click)="photo.click()" [disabled]="busy()">
              <ion-icon name="camera-outline" slot="start"></ion-icon> Add picture
            </ion-button>
            <ion-button fill="outline" (click)="video.click()" [disabled]="busy()">
              <ion-icon name="videocam-outline" slot="start"></ion-icon> Add video
            </ion-button>
            @if (busy()) {
              <ion-spinner name="crescent"></ion-spinner>
            }
          </div>
          <p class="muted ion-margin-horizontal">
            Pictures: JPG, PNG or WebP up to 5 MB (max 8). Videos: MP4, MOV or WebM up to 50 MB (max 3).
          </p>

          <ion-button expand="block" color="danger" fill="clear" class="ion-margin" (click)="remove()"
            >Delete product</ion-button
          >
        }
      } @else {
        <div class="center"><ion-spinner></ion-spinner></div>
      }
    </ion-content>
  `,
})
export class ProductFormPage implements OnInit {
  private readonly admin = inject(AdminService);
  private readonly ui = inject(UiService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  readonly isNew = computed(() => this.id() === 'new');
  readonly categories = signal<NamedItem[]>([]);
  readonly media = signal<ProductMedia[]>([]);
  readonly ready = signal(false);
  readonly busy = signal(false);
  readonly img = imageUrl;
  form: ProductInput = {
    name: '',
    description: '',
    price: 0,
    stock: 0,
    categoryId: null,
    brand: '',
    sizes: '',
    colors: '',
    material: '',
    isActive: true,
  };

  ngOnInit(): void {
    this.admin.categories().subscribe({ next: (c) => this.categories.set(c) });
    if (this.isNew()) {
      this.ready.set(true);
      return;
    }
    this.admin.product(Number(this.id())).subscribe({
      next: (p) => this.fill(p),
      error: (e) => this.ui.error(e),
    });
  }

  private fill(p: AdminProduct): void {
    this.form = {
      name: p.name,
      description: p.description ?? '',
      price: p.price,
      stock: p.stock,
      categoryId: p.categoryId ?? null,
      brand: p.brand ?? '',
      sizes: p.sizes ?? '',
      colors: p.colors ?? '',
      material: p.material ?? '',
      isActive: p.isActive,
    };
    this.media.set(p.media);
    this.ready.set(true);
  }

  save(): void {
    this.busy.set(true);
    const input: ProductInput = { ...this.form, price: Number(this.form.price), stock: Number(this.form.stock) };
    const request = this.isNew() ? this.admin.createProduct(input) : this.admin.updateProduct(Number(this.id()), input);
    request.subscribe({
      next: (p) => {
        this.busy.set(false);
        void this.ui.toast('Product saved.');
        if (this.isNew()) {
          // Open the saved product so pictures and videos can be added.
          void this.router.navigateByUrl(`/admin/products/${p.id}`, { replaceUrl: true });
        }
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }

  upload(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;
    this.busy.set(true);
    this.admin.uploadMedia(Number(this.id()), file).subscribe({
      next: (m) => {
        this.busy.set(false);
        this.media.update((list) => [...list, m]);
        void this.ui.toast(m.type === 'Video' ? 'Video added.' : 'Picture added.');
      },
      error: (e) => {
        this.busy.set(false);
        this.ui.error(e);
      },
    });
  }

  removeMedia(m: ProductMedia): void {
    this.admin.deleteMedia(Number(this.id()), m.id).subscribe({
      next: () => this.media.update((list) => list.filter((i) => i.id !== m.id)),
      error: (e) => this.ui.error(e),
    });
  }

  async remove(): Promise<void> {
    const ok = await this.ui.confirm(
      'Delete product?',
      'Products that already have orders are hidden instead of deleted, so order history stays intact.',
      'Delete',
      true,
    );
    if (!ok) return;
    this.admin.deleteProduct(Number(this.id())).subscribe({
      next: () => void this.router.navigateByUrl('/admin/products', { replaceUrl: true }),
      error: (e) => this.ui.error(e),
    });
  }
}
