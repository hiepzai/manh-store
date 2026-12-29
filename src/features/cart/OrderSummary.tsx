import type { ReactNode } from 'react';
import { formatAmount } from '@cop-store/payment';
import { OrderSummary as SharedOrderSummary, PriceBreakdown as SharedPriceBreakdown } from '@cop-store/ui';
import type { cartTotals, CartItem } from './cartModel';

type Totals = ReturnType<typeof cartTotals>;

function orderBreakdown({ subtotal, shipping, total }: Totals) {
  return {
    lines: [
      { label: 'Tạm tính', value: formatAmount(subtotal) },
      { label: 'Phí giao hàng', value: shipping ? formatAmount(shipping) : 'Miễn phí' },
    ],
    total: formatAmount(total),
  };
}

export function PriceBreakdown(totals: Totals) {
  return <SharedPriceBreakdown {...orderBreakdown(totals)} />;
}

export function OrderSummary({ totals, items, children }: { totals: Totals; items?: CartItem[]; children: ReactNode }) {
  const lines = items?.map(({ product, quantity }) => ({
    id: product.id, label: `${product.name} × ${quantity}`, value: formatAmount(product.price * quantity),
  }));
  return <SharedOrderSummary items={lines} breakdown={orderBreakdown(totals)}>{children}</SharedOrderSummary>;
}
