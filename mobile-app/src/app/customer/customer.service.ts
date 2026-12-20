import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs';

import { API } from '../core/api';
import type {
  Address,
  BusinessSummary,
  Cart,
  NamedItem,
  Order,
  PagedResult,
  ProductDetail,
  ProductSummary,
} from '../core/models';

export interface ProductQuery {
  businessId?: number;
  categoryId?: number | null;
  search?: string;
  page?: number;
  pageSize?: number;
}

function params(values: object): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') p = p.set(key, String(value));
  }
  return p;
}

/** Browsing (public) plus the signed-in customer's cart, addresses, orders and reviews. */
@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);

  readonly carts = signal<Cart[]>([]);
  readonly cartCount = computed(() => this.carts().reduce((n, c) => n + c.items.reduce((m, i) => m + i.quantity, 0), 0));

  // Catalog
  businessCategories(): Observable<NamedItem[]> {
    return this.http.get<NamedItem[]>(`${API}/business-categories`);
  }

  businesses(search?: string, categoryId?: number | null): Observable<BusinessSummary[]> {
    return this.http.get<BusinessSummary[]>(`${API}/businesses`, { params: params({ search, categoryId }) });
  }

  business(id: number): Observable<BusinessSummary> {
    return this.http.get<BusinessSummary>(`${API}/businesses/${id}`);
  }

  categoriesOf(businessId: number): Observable<NamedItem[]> {
    return this.http.get<NamedItem[]>(`${API}/businesses/${businessId}/categories`);
  }

  products(query: ProductQuery): Observable<PagedResult<ProductSummary>> {
    return this.http.get<PagedResult<ProductSummary>>(`${API}/products`, { params: params(query) });
  }

  product(id: number): Observable<ProductDetail> {
    return this.http.get<ProductDetail>(`${API}/products/${id}`);
  }

  // Cart
  loadCart(): Observable<Cart[]> {
    return this.http.get<Cart[]>(`${API}/cart`).pipe(tap((c) => this.carts.set(c)));
  }

  addToCart(productId: number, quantity: number): Observable<Cart[]> {
    return this.http.post<Cart[]>(`${API}/cart/items`, { productId, quantity }).pipe(tap((c) => this.carts.set(c)));
  }

  updateCartItem(itemId: number, quantity: number): Observable<Cart[]> {
    return this.http.put<Cart[]>(`${API}/cart/items/${itemId}`, { quantity }).pipe(tap((c) => this.carts.set(c)));
  }

  removeCartItem(itemId: number): Observable<Cart[]> {
    return this.http.delete<Cart[]>(`${API}/cart/items/${itemId}`).pipe(tap((c) => this.carts.set(c)));
  }

  // Addresses
  addresses(): Observable<Address[]> {
    return this.http.get<Address[]>(`${API}/addresses`);
  }

  addAddress(address: Omit<Address, 'id'>): Observable<Address> {
    return this.http.post<Address>(`${API}/addresses`, address);
  }

  deleteAddress(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/addresses/${id}`);
  }

  // Orders
  placeOrder(businessId: number, addressId: number): Observable<Order> {
    return this.http.post<Order>(`${API}/orders`, { businessId, addressId, paymentMethod: 'CashOnDelivery' });
  }

  orders(): Observable<Order[]> {
    return this.http.get<Order[]>(`${API}/orders`);
  }

  order(id: number): Observable<Order> {
    return this.http.get<Order>(`${API}/orders/${id}`);
  }

  cancelOrder(id: number): Observable<Order> {
    return this.http.post<Order>(`${API}/orders/${id}/cancel`, {});
  }

  review(productId: number, rating: number, comment: string | null): Observable<unknown> {
    return this.http.post(`${API}/products/${productId}/reviews`, { rating, comment });
  }
}
