import type { ReactNode } from 'react';

interface PriceBreakdownProps {
  lines: { label: string; value: string }[];
  total: string;
  totalLabel?: string;
}

export function PriceBreakdown({ lines, total, totalLabel = 'Tổng cộng' }: PriceBreakdownProps) {
  return (
    <dl className="price-breakdown">
      {lines.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      <div className="final-total"><dt>{totalLabel}</dt><dd>{total}</dd></div>
    </dl>
  );
}

export function OrderSummary({ title = 'Tóm tắt đơn hàng', items, breakdown, children }: {
  title?: string;
  items?: { id: string; label: string; value: string }[];
  breakdown: PriceBreakdownProps;
  children?: ReactNode;
}) {
  return (
    <aside className="panel order-summary" aria-label={title}>
      <h2>{title}</h2>
      {items && <ul className="summary-items">
        {items.map(({ id, label, value }) => <li key={id}><span>{label}</span><strong>{value}</strong></li>)}
      </ul>}
      <PriceBreakdown {...breakdown} />
      {children}
    </aside>
  );
}
