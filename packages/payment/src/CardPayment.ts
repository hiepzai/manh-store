import type { IPayment } from './IPayment.js';
import { formatPaymentAmount } from './formatAmount.js';

export class CardPayment implements IPayment {
  pay(amount: number) {
    return `Đã xác nhận thanh toán thẻ ${formatPaymentAmount(amount)} (mô phỏng).`;
  }
}
