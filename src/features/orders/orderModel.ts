import policy from '../../../shared/store-policy.json';
import type { PaymentTransaction } from '@cop-store/payment';
import type { cartTotals } from '../cart/cartModel';

export const orderStatuses = policy.statuses;
export type OrderStatus = keyof typeof orderStatuses;
export const orderTransitions = policy.transitions as Record<OrderStatus, OrderStatus[]>;

export interface Customer {
  name: string;
  phone: string;
  address: string;
  city: string;
}

export interface Order {
  id: string;
  placedAt: string;
  updatedAt: string;
  status: OrderStatus;
  customer: Customer;
  items: Array<{ productId: string; name: string; quantity: number; unitPrice: number }>;
  totals: ReturnType<typeof cartTotals>;
  paymentLabel: string;
  paymentResult: string;
  paymentTransaction?: PaymentTransaction;
}

export const orderDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
