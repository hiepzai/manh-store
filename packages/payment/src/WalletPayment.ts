import type { IPayment } from './IPayment.js';
import { formatPaymentAmount } from './formatAmount.js';

export class WalletPayment implements IPayment {
  pay(amount: number) {
    return `Đã trừ ${formatPaymentAmount(amount)} qua ví điện tử (mô phỏng).`;
  }
}
