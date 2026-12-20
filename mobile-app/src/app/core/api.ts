import { environment } from '../../environments/environment';

import type { OrderStatus, UserRole } from './models';

const SERVER_KEY = 'clothingstore.server';

/** The server address saved in the app ("Server address" on the sign-in screen), if any. */
export function savedServer(): string | null {
  try {
    return localStorage.getItem(SERVER_KEY);
  } catch {
    return null;
  }
}

/** "abc.trycloudflare.com" -> "https://abc.trycloudflare.com/api". Returns null for an invalid address. */
export function normalizeServer(input: string): string | null {
  let value = input.trim().replace(/\/+$/, '');
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    const path = url.pathname.replace(/\/+$/, '');
    return `${url.origin}${path.endsWith('/api') ? path : `${path}/api`}`;
  } catch {
    return null;
  }
}

/** Saves (or with null, clears) the server address. The app must reload to use it. */
export function saveServer(apiUrl: string | null): void {
  if (apiUrl) localStorage.setItem(SERVER_KEY, apiUrl);
  else localStorage.removeItem(SERVER_KEY);
}

/** API base URL: the address saved in the app, otherwise the one built into this version. */
export const API = savedServer() ?? environment.apiUrl;
export const DEFAULT_API = environment.apiUrl;
const API_ORIGIN = API.replace(/\/api\/?$/, '');

/** Image URLs from the API are relative (/uploads/...); make them absolute for the app. */
export function imageUrl(url?: string | null): string {
  if (!url) return 'assets/placeholder.svg';
  return /^https?:\/\//.test(url) ? url : `${API_ORIGIN}${url}`;
}

export function homeUrl(role: UserRole | undefined | null): string {
  switch (role) {
    case 'BusinessAdmin':
      return '/admin';
    case 'Customer':
      return '/customer';
    default:
      return '/login';
  }
}

/** Mirrors the server's allowed order status transitions. */
export const NEXT_ORDER_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

export const ORDER_FLOW: OrderStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

export function statusColor(status?: string | null): string {
  switch (status) {
    case 'Active':
    case 'Approved':
    case 'Delivered':
    case 'Paid':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'Confirmed':
    case 'Processing':
    case 'Shipped':
      return 'primary';
    case 'Rejected':
    case 'Suspended':
    case 'Cancelled':
    case 'Failed':
      return 'danger';
    default:
      return 'medium';
  }
}
