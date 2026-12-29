import { formatAmount, formatPaymentAmount } from './formatAmount.js';
import { paymentMethods } from './paymentMethods.js';

export type PaymentMethod = keyof typeof paymentMethods;

export const paymentStatusLabels = {
  awaiting_cash: 'Chờ thu tiền mặt',
  paid: 'Đã thanh toán',
  refunded: 'Đã hoàn tiền',
  voided: 'Đã hủy thu tiền',
} as const;

export interface PaymentEvidence {
  transferAmount?: number;
  transferReference?: string;
  testCard?: 'approved' | 'declined';
}

export interface PaymentTransaction {
  id: string;
  method: PaymentMethod;
  amount: number;
  status: keyof typeof paymentStatusLabels;
  createdAt: string;
  updatedAt: string;
  message: string;
  balanceAfter?: number;
  transferReference?: string;
}

export class PaymentDeclined extends Error {}

function checkBalance(balance: number | undefined): number {
  if (typeof balance !== 'number' || !Number.isSafeInteger(balance) || balance < 0) {
    throw new RangeError('Số dư ví thử nghiệm không hợp lệ.');
  }
  return balance;
}

export function processPayment(method: PaymentMethod, amount: number, evidence: PaymentEvidence & { requestId?: string } = {}, walletBalance?: number): PaymentTransaction {
  const price = formatPaymentAmount(amount);
  if (method === 'bank' && evidence.transferAmount !== undefined && evidence.transferAmount !== amount) {
    throw new PaymentDeclined(`Chuyển khoản chưa được xác nhận. Số tiền cần chuyển là ${price}.`);
  }
  const transferReference = method === 'bank' ? evidence.transferReference?.trim().toUpperCase() : undefined;
  if (transferReference !== undefined && (!transferReference || transferReference !== evidence.requestId?.toUpperCase())) {
    throw new PaymentDeclined('Mã tham chiếu chuyển khoản không khớp. Hãy dùng mã trong QR của lượt đặt này.');
  }
  if (method === 'card' && evidence.testCard === 'declined') {
    throw new PaymentDeclined('Thẻ thử nghiệm bị từ chối. Hãy chọn thẻ thử nghiệm hợp lệ hoặc đổi phương thức.');
  }

  let balanceAfter: number | undefined;
  if (method === 'wallet') {
    const balance = checkBalance(walletBalance);
    if (balance < amount) throw new PaymentDeclined(`Ví thử nghiệm chỉ còn ${formatAmount(balance)}, chưa đủ để thanh toán ${price}.`);
    balanceAfter = balance - amount;
  }

  const now = new Date().toISOString();
  return {
    id: 'GD-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase(),
    method, amount, status: method === 'cash' ? 'awaiting_cash' : 'paid', createdAt: now, updatedAt: now,
    message: method === 'cash' ? `Chờ thu ${price} tiền mặt (mô phỏng).` : paymentMethods[method].pay(amount),
    ...(balanceAfter !== undefined && { balanceAfter }),
    ...(transferReference !== undefined && { transferReference }),
  };
}

export function collectCash(payment: PaymentTransaction): PaymentTransaction {
  if (payment.status !== 'awaiting_cash') return payment;
  return { ...payment, status: 'paid', updatedAt: new Date().toISOString(), message: paymentMethods.cash.pay(payment.amount) };
}

export function reversePayment(payment: PaymentTransaction, walletBalance?: number): PaymentTransaction {
  if (payment.status === 'refunded' || payment.status === 'voided') return payment;
  const updatedAt = new Date().toISOString();
  if (payment.status === 'awaiting_cash') {
    return { ...payment, status: 'voided', updatedAt, message: 'Đã hủy yêu cầu thu tiền mặt (mô phỏng).' };
  }
  const price = formatPaymentAmount(payment.amount);
  const balanceAfter = payment.method === 'wallet' ? checkBalance(checkBalance(walletBalance) + payment.amount) : undefined;
  return {
    ...payment, status: 'refunded', updatedAt, message: `Đã hoàn ${price} (mô phỏng).`,
    ...(balanceAfter !== undefined && { balanceAfter }),
  };
}
