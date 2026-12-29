import type { ReactNode } from 'react';
import { formatAmount } from '@cop-store/payment';
import type { cartTotals, CartItem } from './cartModel';

type Totals = ReturnType<typeof cartTotals>;

export function PriceBreakdown({ subtotal, shipping, total }: Totals) {
  return (
    <dl className="price-breakdown">
      <div><dt>Tạm tính</dt><dd>{formatAmount(subtotal)}</dd></div>
      <div><dt>Phí giao hàng</dt><dd>{shipping ? formatAmount(shipping) : 'Miễn phí'}</dd></div>
      <div className="final-total"><dt>Tổng cộng</dt><dd>{formatAmount(total)}</dd></div>
    </dl>
  );
}

export function OrderSummary({ totals, items, children }: { totals: Totals; items?: CartItem[]; children: ReactNode }) {
  return (
    <aside className="panel order-summary" aria-label="Tóm tắt đơn hàng">
      <h2>Tóm tắt đơn hàng</h2>
      {items && (
        <ul className="summary-items">
          {items.map(({ product, quantity }) => <li key={product.id}><span>{product.name} × {quantity}</span><strong>{formatAmount(product.price * quantity)}</strong></li>)}
        </ul>
      )}
      <PriceBreakdown {...totals} />
      {children}
    </aside>
  );
}
