// Types mirroring the clothing store .NET API responses.

export type UserRole = 'BusinessAdmin' | 'Customer';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type MediaType = 'Image' | 'Video';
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
  approvalStatus: ApprovalStatus;
  username?: string | null;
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
  hasVideo: boolean;
  brand?: string | null;
  rating?: number | null;
  reviewCount: number;
}

export interface ProductMedia {
  id: number;
  url: string;
  type: MediaType;
}

export interface ClothingDetails {
  brand?: string | null;
  sizes?: string | null;
  colors?: string | null;
  material?: string | null;
}

export interface Review {
  id: number;
  userName: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
}

export interface ProductDetail extends Omit<ProductSummary, 'imageUrl' | 'hasVideo'>, ClothingDetails {
  description?: string | null;
  media: ProductMedia[];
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

export interface AdminProduct extends ClothingDetails {
  id: number;
  name: string;
  description?: string | null;
  price: number;
  stock: number;
  isActive: boolean;
  categoryId?: number | null;
  categoryName?: string | null;
  media: ProductMedia[];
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
  pendingCustomers: number;
  totalProducts: number;
  lowStockProducts: number;
  bestSellers: BestSeller[];
}

export interface AdminCustomer {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  approvalStatus: ApprovalStatus;
  isActive: boolean;
  registeredAt: string;
  orderCount: number;
  totalSpent: number;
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
