import { Component, inject, signal } from '@angular/core';

import { WordsPipe } from '../core/format';
import { IONIC, completeRefresh } from '../core/ionic';
import type { PlatformUser, UserRole } from '../core/models';
import { UiService } from '../core/ui.service';

import { SuperAdminService } from './superadmin.service';

@Component({
  selector: 'app-users',
  imports: [WordsPipe, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar color="primary"><ion-title>Users</ion-title></ion-toolbar>
      <ion-toolbar>
        <ion-searchbar placeholder="Search name or email" [debounce]="350" (ionInput)="onSearch($event)"></ion-searchbar>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment [value]="role()" (ionChange)="setRole($event.detail.value)">
          <ion-segment-button value="Customer"><ion-label>Customers</ion-label></ion-segment-button>
          <ion-segment-button value="BusinessAdmin"><ion-label>Business admins</ion-label></ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      <ion-list>
        @for (u of users(); track u.id) {
          <ion-item>
            <ion-label>
              <h2>{{ u.name }}</h2>
              <p>{{ u.email }}@if (u.phone) { · {{ u.phone }} }</p>
              <p>{{ u.role | words }}@if (u.role === 'Customer') { · {{ u.orderCount }} order(s) }</p>
            </ion-label>
            <ion-toggle slot="end" [checked]="u.isActive" (ionChange)="toggle(u, $event)" [attr.aria-label]="'Active: ' + u.name"></ion-toggle>
          </ion-item>
        } @empty {
          <div class="empty"><ion-icon name="people-outline"></ion-icon>No users found.</div>
        }
      </ion-list>
    </ion-content>
  `,
})
export class UsersPage {
  private readonly api = inject(SuperAdminService);
  private readonly ui = inject(UiService);

  readonly role = signal<UserRole>('Customer');
  readonly users = signal<PlatformUser[]>([]);
  private search = '';

  ionViewWillEnter(): void {
    this.load();
  }

  setRole(value: unknown): void {
    this.role.set((value as UserRole) ?? 'Customer');
    this.load();
  }

  onSearch(event: Event): void {
    this.search = ((event.target as HTMLIonSearchbarElement).value ?? '').trim();
    this.load();
  }

  load(event?: Event): void {
    this.api.users(this.role(), this.search).subscribe({
      next: (u) => {
        this.users.set(u);
        if (event) completeRefresh(event);
      },
      error: (e) => {
        if (event) completeRefresh(event);
        this.ui.error(e);
      },
    });
  }

  async toggle(user: PlatformUser, event: Event): Promise<void> {
    const toggleEl = event.target as HTMLIonToggleElement;
    const isActive = toggleEl.checked;
    const ok = isActive || (await this.ui.confirm(`Suspend ${user.name}?`, 'They will be signed out and cannot sign in until re-activated.', 'Suspend', true));
    if (!ok) {
      toggleEl.checked = true;
      return;
    }
    this.api.setUserActive(user.id, isActive).subscribe({
      next: () => {
        this.users.update((list) => list.map((u) => (u.id === user.id ? { ...u, isActive } : u)));
        void this.ui.toast(isActive ? `${user.name} re-activated.` : `${user.name} suspended.`);
      },
      error: (e) => {
        toggleEl.checked = !isActive;
        this.ui.error(e);
      },
    });
  }
}
