import { Banknote, CreditCard, Landmark, Wallet, type LucideIcon } from 'lucide-react';
import policy from '../shared/store-policy.json';

export interface PaymentOption {
  id: keyof typeof policy.payments;
  label: string;
  icon: LucideIcon;
}

export const paymentOptions: PaymentOption[] = [
  { id: 'cash', label: policy.payments.cash, icon: Banknote },
  { id: 'bank', label: policy.payments.bank, icon: Landmark },
  { id: 'card', label: policy.payments.card, icon: CreditCard },
  { id: 'wallet', label: policy.payments.wallet, icon: Wallet },
];
