import { BankPayment } from './BankPayment.js';
import { CardPayment } from './CardPayment.js';
import { CashPayment } from './CashPayment.js';
import type { IPayment } from './IPayment.js';
import { WalletPayment } from './WalletPayment.js';

export const paymentMethods = {
  cash: new CashPayment(),
  bank: new BankPayment(),
  card: new CardPayment(),
  wallet: new WalletPayment(),
} satisfies Record<string, IPayment>;
