import type { ReactNode } from 'react';

export function StatusBadge({ status, children }: { status: string; children: ReactNode }) {
  return <span className={`order-status order-status--${status}`}>{children}</span>;
}
