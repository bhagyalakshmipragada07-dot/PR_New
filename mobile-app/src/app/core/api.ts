import { environment } from '../../environments/environment';

import type { OrderStatus, UserRole } from './models';

export const API = environment.apiUrl;
const API_ORIGIN = API.replace(/\/api\/?$/, '');

/** Image URLs from the API are relative (/uploads/...); make them absolute for the app. */
export function imageUrl(url?: string | null): string {
  if (!url) return 'assets/placeholder.svg';
  return /^https?:\/\//.test(url) ? url : `${API_ORIGIN}${url}`;
}

export function homeUrl(role: UserRole | undefined | null): string {
  switch (role) {
    case 'SuperAdmin':
      return '/superadmin';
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
