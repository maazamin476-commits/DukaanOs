import type { ExpenseCategory, Language, PaymentMethod, PlanId, ProductUnit } from '../lib/plans';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  preferredLang: Language;
  activeShopId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Shop {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  city: string;
  phone?: string;
  address?: string;
  currency: 'PKR';
  taxRate: number;
  isDemo: boolean;
  plan: PlanId;
  planStatus: 'active' | 'trial' | 'cancelled';
  aiQueriesUsed: number;
  aiQueriesMonth: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  shopId: string;
  ownerId: string;
  name: string;
  sku: string;
  category: string;
  purchasePrice: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold: number;
  unit: ProductUnit;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Sale {
  id: string;
  shopId: string;
  ownerId: string;
  invoiceNumber: string;
  customerName?: string;
  customerPhone?: string;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  totalCost: number;
  grossProfit: number;
  amountPaid: number;
  changeGiven: number;
  itemCount: number;
  topItemName: string;
  saleDate: string;
  saleMonth: string;
  status: 'completed' | 'voided';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SaleItem {
  id: string;
  shopId: string;
  ownerId: string;
  saleId: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  unitPrice: number;
  lineTotal: number;
  lineCost: number;
  lineProfit: number;
  saleDate: string;
  saleMonth: string;
}

export interface Expense {
  id: string;
  shopId: string;
  ownerId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  expenseDate: string;
  expenseMonth: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiLog {
  id: string;
  shopId: string;
  ownerId: string;
  question: string;
  answer: string;
  language: Language;
  createdAt?: unknown;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface ValidatedSalePayload {
  invoiceNumber: string;
  saleDate: string;
  saleMonth: string;
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  totalCost: number;
  grossProfit: number;
  amountPaid: number;
  changeGiven: number;
  itemCount: number;
  topItemName: string;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
  items: Array<{
    productId: string;
    productName: string;
    sku: string;
    quantity: number;
    unitCost: number;
    unitPrice: number;
    lineTotal: number;
    lineCost: number;
    lineProfit: number;
  }>;
}

export interface UpgradeRequest {
  id: string;
  shopId: string;
  ownerId: string;
  ownerEmail: string;
  shopName: string;
  requestedPlan: 'starter' | 'business' | 'pro';
  amountPkr: number;
  paymentMethod: 'easypaisa';
  senderAccount: string;
  transactionId: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppSection =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'sales'
  | 'expenses'
  | 'reports'
  | 'assistant'
  | 'subscription'
  | 'settings';
