// Types mirroring the MultiMart .NET API responses.

export type UserRole = 'SuperAdmin' | 'BusinessAdmin' | 'Customer';
export type BusinessStatus = 'Pending' | 'Active' | 'Rejected' | 'Suspended';
export type OrderStatus = 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
export type PaymentMethod = 'CashOnDelivery';
export type PaymentStatus = 'Pending' | 'Paid' | 'Refunded' | 'Failed';

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  businessId?: number | null;
  businessName?: string | null;
  businessStatus?: BusinessStatus | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  user: User;
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface NamedItem {
  id: number;
  name: string;
}

export interface BusinessSummary {
  id: number;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
  category?: string | null;
  address?: string | null;
  phone?: string | null;
}

export interface ProductSummary {
  id: number;
  businessId: number;
  businessName: string;
  name: string;
  price: number;
  stock: number;
  categoryId?: number | null;
  categoryName?: string | null;
  imageUrl?: string | null;
  rating?: number | null;
  reviewCount: number;
}

export interface ProductImage {
  id: number;
  url: string;
}

export interface Review {
  id: number;
  userName: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
}

export interface ProductDetail extends Omit<ProductSummary, 'imageUrl'> {
  description?: string | null;
  images: ProductImage[];
  reviews: Review[];
}

export interface Address {
  id: number;
  label: string;
  line1: string;
  city?: string | null;
  postalCode?: string | null;
  phone?: string | null;
}

export interface CartItem {
  id: number;
  productId: number;
  productName: string;
  imageUrl?: string | null;
  price: number;
  quantity: number;
  stock: number;
  lineTotal: number;
}

export interface Cart {
  id: number;
  businessId: number;
  businessName: string;
  items: CartItem[];
  subtotal: number;
}

export interface OrderItem {
  productId: number;
  productName: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  businessId: number;
  businessName: string;
  total: number;
  status: OrderStatus;
  paymentMethod?: PaymentMethod | null;
  paymentStatus?: PaymentStatus | null;
  deliveryAddress: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  customer: { id: number; name: string; email: string; phone?: string | null };
}

// Business Admin
export interface MyBusiness {
  id: number;
  name: string;
  description?: string | null;
  phone?: string | null;
  address?: string | null;
  logoUrl?: string | null;
  businessCategoryId?: number | null;
  category?: string | null;
  status: BusinessStatus;
  statusReason?: string | null;
  createdAt: string;
}

export interface AdminProduct {
  id: number;
  name: string;
  description?: string | null;
  price: number;
  stock: number;
  isActive: boolean;
  categoryId?: number | null;
  categoryName?: string | null;
  images: ProductImage[];
  createdAt: string;
}

export interface BestSeller {
  productId: number;
  productName: string;
  quantitySold: number;
}

export interface AdminDashboard {
  totalSales: number;
  totalOrders: number;
  pendingOrders: number;
  totalCustomers: number;
  totalProducts: number;
  lowStockProducts: number;
  bestSellers: BestSeller[];
}

export interface AdminCustomer {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
}

export interface SalesReport {
  from: string;
  to: string;
  totalOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  deliveredSales: number;
  daily: { date: string; orders: number; sales: number }[];
  topProducts: BestSeller[];
}

// Super Admin
export interface PlatformDashboard {
  totalBusinesses: number;
  activeBusinesses: number;
  pendingBusinesses: number;
  suspendedBusinesses: number;
  totalCustomers: number;
  totalOrders: number;
  totalSales: number;
}

export interface BusinessRow {
  id: number;
  name: string;
  category?: string | null;
  status: BusinessStatus;
  statusReason?: string | null;
  createdAt: string;
  ownerId: number;
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string | null;
  ownerIsActive: boolean;
}

export interface BusinessDetail {
  business: BusinessRow;
  description?: string | null;
  phone?: string | null;
  address?: string | null;
  performance: { products: number; orders: number; deliveredOrders: number; sales: number; customers: number };
}

export interface PlatformUser {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
}

export interface AuditLog {
  id: number;
  userId?: number | null;
  userEmail?: string | null;
  businessId?: number | null;
  action: string;
  details?: string | null;
  createdAt: string;
}
