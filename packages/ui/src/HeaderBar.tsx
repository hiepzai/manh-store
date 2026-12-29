import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export function HeaderBar({ children, className = '', contentClassName }: {
  children: ReactNode;
  className?: string;
  contentClassName: string;
}) {
  return <header className={`site-header ${className}`}><div className={contentClassName}>{children}</div></header>;
}

export function NavMenu({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <details className={`reference-menu ${className}`} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }} onKeyDown={(event) => {
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }
    }} onClick={(event) => {
      if (event.target instanceof Element && event.target.closest('.reference-menu-items a, .reference-menu-items button')) {
        event.currentTarget.open = false;
      }
    }}>
      <summary>{label}<ChevronDown size={15} aria-hidden="true" /></summary>
      <div className="reference-menu-items">{children}</div>
    </details>
  );
}
