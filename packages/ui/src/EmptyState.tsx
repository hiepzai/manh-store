import { ArrowRight, type LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  href: string;
  action: string;
}

export function EmptyState({ icon: Icon, title, description, href, action }: EmptyStateProps) {
  return (
    <section className="empty-state">
      <span className="empty-state-icon"><Icon size={30} aria-hidden="true" /></span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      <a className="button button-primary" href={href}>{action} <ArrowRight size={17} aria-hidden="true" /></a>
    </section>
  );
}
