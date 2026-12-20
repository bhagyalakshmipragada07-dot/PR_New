import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';

import { API } from './api';

/** The app/store name. The admin can change it in "App settings"; every screen and the browser tab follow it. */
@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly http = inject(HttpClient);
  private readonly title = inject(Title);

  readonly name = signal('Trendy Threads');
  readonly description = signal<string | null>('Fashion for everyone');

  constructor() {
    this.reload();
  }

  reload(): void {
    this.http.get<{ name: string; description?: string | null }>(`${API}/store`).subscribe({
      next: (s) => this.set(s.name, s.description ?? null),
      error: () => undefined,
    });
  }

  set(name: string, description: string | null): void {
    this.name.set(name);
    this.description.set(description);
    this.title.setTitle(name);
  }
}
