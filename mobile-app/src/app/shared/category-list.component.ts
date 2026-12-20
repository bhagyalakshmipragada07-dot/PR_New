import { Component, inject, input, signal, type OnInit } from '@angular/core';
import type { Observable } from 'rxjs';

import { IONIC } from '../core/ionic';
import type { NamedItem } from '../core/models';
import { UiService } from '../core/ui.service';

export interface CategoryApi {
  list(): Observable<NamedItem[]>;
  add(name: string): Observable<NamedItem>;
  rename(id: number, name: string): Observable<NamedItem>;
  remove(id: number): Observable<void>;
}

/** Add / rename / delete list for named categories (product categories or business types). */
@Component({
  selector: 'app-category-list',
  imports: [...IONIC],
  template: `
    <ion-list>
      @for (c of items(); track c.id) {
        <ion-item>
          <ion-label>{{ c.name }}</ion-label>
          <ion-button slot="end" fill="clear" (click)="rename(c)">Rename</ion-button>
          <ion-button slot="end" fill="clear" color="danger" (click)="remove(c)" [attr.aria-label]="'Delete ' + c.name">
            <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
          </ion-button>
        </ion-item>
      } @empty {
        <ion-item lines="none"><ion-label class="muted">Nothing here yet.</ion-label></ion-item>
      }
    </ion-list>
    <ion-button expand="block" fill="outline" class="ion-margin" (click)="add()">
      <ion-icon name="add-outline" slot="start"></ion-icon> Add
    </ion-button>
  `,
})
export class CategoryListComponent implements OnInit {
  private readonly ui = inject(UiService);
  readonly api = input.required<CategoryApi>();
  readonly items = signal<NamedItem[]>([]);

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.api()
      .list()
      .subscribe({ next: (c) => this.items.set(c), error: (e) => this.ui.error(e) });
  }

  async add(): Promise<void> {
    const name = await this.ui.prompt('Add', { label: 'Name' });
    if (!name) return;
    this.api()
      .add(name)
      .subscribe({ next: () => this.reload(), error: (e) => this.ui.error(e) });
  }

  async rename(item: NamedItem): Promise<void> {
    const name = await this.ui.prompt('Rename', { label: 'Name', value: item.name });
    if (!name || name === item.name) return;
    this.api()
      .rename(item.id, name)
      .subscribe({ next: () => this.reload(), error: (e) => this.ui.error(e) });
  }

  async remove(item: NamedItem): Promise<void> {
    if (!(await this.ui.confirm(`Delete "${item.name}"?`, '', 'Delete', true))) return;
    this.api()
      .remove(item.id)
      .subscribe({ next: () => this.reload(), error: (e) => this.ui.error(e) });
  }
}
