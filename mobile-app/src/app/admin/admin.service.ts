import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { API } from '../core/api';
import type {
  AdminCustomer,
  AdminDashboard,
  AdminProduct,
  MyBusiness,
  NamedItem,
  Order,
  OrderStatus,
  ApprovalStatus,
  ProductMedia,
  SalesReport,
} from '../core/models';

export interface ProductInput {
  name: string;
  description?: string | null;
  price: number;
  stock: number;
  categoryId?: number | null;
  brand?: string | null;
  sizes?: string | null;
  colors?: string | null;
  material?: string | null;
  isActive: boolean;
}

export interface BusinessInput {
  name: string;
  description?: string | null;
  phone?: string | null;
  address?: string | null;
  businessCategoryId?: number | null;
}

/** Business Admin APIs. The server limits every call to the admin's own business. */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API}/admin`;

  myBusiness(): Observable<MyBusiness> {
    return this.http.get<MyBusiness>(`${this.base}/business`);
  }

  updateBusiness(input: BusinessInput): Observable<MyBusiness> {
    return this.http.put<MyBusiness>(`${this.base}/business`, input);
  }

  dashboard(): Observable<AdminDashboard> {
    return this.http.get<AdminDashboard>(`${this.base}/dashboard`);
  }

  categories(): Observable<NamedItem[]> {
    return this.http.get<NamedItem[]>(`${this.base}/categories`);
  }

  addCategory(name: string): Observable<NamedItem> {
    return this.http.post<NamedItem>(`${this.base}/categories`, { name });
  }

  renameCategory(id: number, name: string): Observable<NamedItem> {
    return this.http.put<NamedItem>(`${this.base}/categories/${id}`, { name });
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/categories/${id}`);
  }

  products(search?: string, lowStock?: boolean): Observable<AdminProduct[]> {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    if (lowStock) params = params.set('lowStock', 'true');
    return this.http.get<AdminProduct[]>(`${this.base}/products`, { params });
  }

  product(id: number): Observable<AdminProduct> {
    return this.http.get<AdminProduct>(`${this.base}/products/${id}`);
  }

  createProduct(input: ProductInput): Observable<AdminProduct> {
    return this.http.post<AdminProduct>(`${this.base}/products`, input);
  }

  updateProduct(id: number, input: ProductInput): Observable<AdminProduct> {
    return this.http.put<AdminProduct>(`${this.base}/products/${id}`, input);
  }

  setStock(id: number, stock: number): Observable<AdminProduct> {
    return this.http.patch<AdminProduct>(`${this.base}/products/${id}/stock`, { stock });
  }

  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/products/${id}`);
  }

  /** Uploads a picture (JPG/PNG/WebP, 5 MB) or a video (MP4/MOV/WebM, 50 MB). */
  uploadMedia(productId: number, file: File): Observable<ProductMedia> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ProductMedia>(`${this.base}/products/${productId}/media`, form);
  }

  deleteMedia(productId: number, mediaId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/products/${productId}/media/${mediaId}`);
  }

  orders(status?: OrderStatus | null): Observable<Order[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<Order[]>(`${this.base}/orders`, { params });
  }

  order(id: number): Observable<Order> {
    return this.http.get<Order>(`${this.base}/orders/${id}`);
  }

  setOrderStatus(id: number, status: OrderStatus): Observable<Order> {
    return this.http.patch<Order>(`${this.base}/orders/${id}`, { status });
  }

  customers(status?: ApprovalStatus | null): Observable<AdminCustomer[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<AdminCustomer[]>(`${this.base}/customers`, { params });
  }

  approveCustomer(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/customers/${id}/approve`, {});
  }

  rejectCustomer(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/customers/${id}/reject`, {});
  }

  setCustomerActive(id: number, isActive: boolean): Observable<void> {
    return this.http.patch<void>(`${this.base}/customers/${id}/status`, { isActive });
  }

  salesReport(from?: string, to?: string): Observable<SalesReport> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<SalesReport>(`${this.base}/reports/sales`, { params });
  }
}
