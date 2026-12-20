import type { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';

@Injectable({ providedIn: 'root' })
export class UiService {
  private readonly toasts = inject(ToastController);
  private readonly alerts = inject(AlertController);

  async toast(message: string, color: 'success' | 'danger' | 'medium' = 'success'): Promise<void> {
    const toast = await this.toasts.create({ message, color, duration: 2500, position: 'top' });
    await toast.present();
  }

  error(err: unknown): void {
    void this.toast(errorMessage(err), 'danger');
  }

  async confirm(header: string, message: string, confirmText = 'OK', destructive = false): Promise<boolean> {
    const alert = await this.alerts.create({
      header,
      message,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: confirmText, role: destructive ? 'destructive' : 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm' || role === 'destructive';
  }

  /** Asks for a single text or number value. Resolves to null when cancelled. */
  async prompt(
    header: string,
    options: { label: string; value?: string; type?: 'text' | 'number'; message?: string },
  ): Promise<string | null> {
    const alert = await this.alerts.create({
      header,
      message: options.message,
      inputs: [{ name: 'value', type: options.type ?? 'text', placeholder: options.label, value: options.value ?? '' }],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Save', role: 'confirm' },
      ],
    });
    await alert.present();
    const { role, data } = await alert.onDidDismiss<{ values: { value: string } }>();
    return role === 'confirm' ? (data?.values.value ?? '').trim() : null;
  }
}

/** Turns an API error (RFC 7807 problem details) into a readable message. */
export function errorMessage(err: unknown): string {
  const http = err as HttpErrorResponse;
  if (http?.status === 0)
    return 'Cannot reach the store server. Check your internet connection, or update "Server address" on the sign-in screen.';
  const body = http?.error as { detail?: string; title?: string; errors?: Record<string, string[]> } | null;
  if (body?.errors) {
    const first = Object.values(body.errors)[0]?.[0];
    if (first) return first;
  }
  if (http?.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  return body?.detail ?? body?.title ?? 'Something went wrong. Please try again.';
}
