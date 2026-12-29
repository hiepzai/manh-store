import type { Product } from '../features/catalog/catalog';
import type { Order } from '../features/orders/orderModel';

export interface Account {
  id: string;
  name: string;
  email: string;
  username: string;
  role: 'admin' | 'customer';
}

export interface AdminOrder extends Order {
  accountEmail: string;
}

export interface AdminCustomer extends Account {
  createdAt: string;
  orderCount: number;
}

export interface AdminSnapshot {
  products: Product[];
  orders: AdminOrder[];
  customers: AdminCustomer[];
  users: AdminCustomer[];
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!data || !response.ok) {
    throw new ApiError(response.status, data?.error ?? 'Không kết nối được với cửa hàng. Vui lòng thử lại.');
  }
  return data as T;
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra. Vui lòng thử lại.';
}
