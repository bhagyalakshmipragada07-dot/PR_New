import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { API } from '../core/api';
import type {
  AuditLog,
  BusinessDetail,
  BusinessRow,
  BusinessStatus,
  NamedItem,
  PlatformDashboard,
  PlatformUser,
  UserRole,
} from '../core/models';

export type BusinessAction = 'approve' | 'reject' | 'suspend' | 'activate';

export interface CreateBusinessInput {
  adminName: string;
  adminEmail: string;
  adminPhone?: string;
  adminPassword: string;
  businessName: string;
  description?: string;
  businessCategoryId?: number | null;
  phone?: string;
  address?: string;
}

@Injectable({ providedIn: 'root' })
export class SuperAdminService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API}/superadmin`;

  dashboard(): Observable<PlatformDashboard> {
    return this.http.get<PlatformDashboard>(`${this.base}/dashboard`);
  }

  businesses(status?: BusinessStatus | null, search?: string): Observable<BusinessRow[]> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    if (search) params = params.set('search', search);
    return this.http.get<BusinessRow[]>(`${this.base}/businesses`, { params });
  }

  business(id: number): Observable<BusinessDetail> {
    return this.http.get<BusinessDetail>(`${this.base}/businesses/${id}`);
  }

  createBusiness(input: CreateBusinessInput): Observable<BusinessDetail> {
    return this.http.post<BusinessDetail>(`${this.base}/businesses`, input);
  }

  changeStatus(id: number, action: BusinessAction, reason?: string | null): Observable<BusinessDetail> {
    return this.http.post<BusinessDetail>(`${this.base}/businesses/${id}/${action}`, { reason: reason || null });
  }

  users(role?: UserRole | null, search?: string): Observable<PlatformUser[]> {
    let params = new HttpParams();
    if (role) params = params.set('role', role);
    if (search) params = params.set('search', search);
    return this.http.get<PlatformUser[]>(`${this.base}/users`, { params });
  }

  setUserActive(id: number, isActive: boolean): Observable<void> {
    return this.http.patch<void>(`${this.base}/users/${id}/status`, { isActive });
  }

  businessCategories(): Observable<NamedItem[]> {
    return this.http.get<NamedItem[]>(`${API}/business-categories`);
  }

  addBusinessCategory(name: string): Observable<NamedItem> {
    return this.http.post<NamedItem>(`${this.base}/business-categories`, { name });
  }

  renameBusinessCategory(id: number, name: string): Observable<NamedItem> {
    return this.http.put<NamedItem>(`${this.base}/business-categories/${id}`, { name });
  }

  deleteBusinessCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/business-categories/${id}`);
  }

  auditLogs(take = 100): Observable<AuditLog[]> {
    return this.http.get<AuditLog[]>(`${this.base}/audit-logs`, { params: new HttpParams().set('take', take) });
  }
}
