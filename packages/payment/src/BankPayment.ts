import type { IPayment } from './IPayment.js';
import { formatPaymentAmount } from './formatAmount.js';

export class BankPayment implements IPayment {
  pay(amount: number) {
    return `Đã xác nhận chuyển khoản ${formatPaymentAmount(amount)} (mô phỏng).`;
  }
}
