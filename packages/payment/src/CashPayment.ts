import type { IPayment } from './IPayment.js';
import { formatPaymentAmount } from './formatAmount.js';

export class CashPayment implements IPayment {
  pay(amount: number) {
    return `Thu ${formatPaymentAmount(amount)} tiền mặt khi nhận hàng (mô phỏng).`;
  }
}
