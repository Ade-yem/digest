import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export type CardVariant = 'outlined' | 'interactive' | 'action';

interface BaseCardProps {
  variant?: CardVariant;
  className?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  outlined:
    'rounded border border-ink-250 bg-white p-4 dark:border-ink-700 dark:bg-ink-900',
  interactive:
    'block rounded border border-ink-250 bg-white p-4 transition-colors hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 dark:border-ink-700 dark:bg-ink-900 dark:hover:bg-ink-800 dark:focus-visible:ring-accent-300',
  action:
    'rounded border border-ink-250 bg-ink-100 p-6 dark:border-ink-700 dark:bg-ink-900',
};

export function Card({ variant = 'outlined', className = '', children }: BaseCardProps) {
  return <article className={`${VARIANT_CLASSES[variant]} ${className}`}>{children}</article>;
}

export function InteractiveCardLink({
  to,
  href,
  className = '',
  children,
}: {
  to?: string;
  href?: string;
  className?: string;
  children: ReactNode;
}) {
  const classes = `${VARIANT_CLASSES.interactive} ${className}`;
  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
      {children}
    </a>
  );
}
