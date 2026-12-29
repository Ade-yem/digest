import type { ReactNode } from 'react';

export type BadgeVariant = 'success' | 'status' | 'warning' | 'error' | 'neutral' | 'numeric' | 'dot';

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
  'aria-label'?: string;
}

const VARIANT_CLASSES: Record<Exclude<BadgeVariant, 'dot'>, string> = {
  success:
    'inline-flex items-center gap-1.5 rounded-full bg-status-completed-bg px-3 py-1 text-xs font-medium text-status-completed',
  status:
    'inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-3 py-1 text-xs font-medium text-accent-600 dark:bg-accent-900/40 dark:text-accent-300',
  warning:
    'inline-flex items-center gap-1.5 rounded-full bg-status-processing-bg px-3 py-1 text-xs font-medium text-status-processing',
  error:
    'inline-flex items-center gap-1.5 rounded-full bg-status-failed-bg px-3 py-1 text-xs font-medium text-status-failed',
  neutral:
    'inline-flex items-center gap-1.5 rounded-full bg-ink-200 px-3 py-1 text-xs font-medium text-ink-600 dark:bg-ink-800 dark:text-ink-300',
  numeric:
    'inline-flex items-center justify-center rounded-full border border-ink-250 bg-ink-100 px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-ink-500 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-300',
};

export function Badge({
  variant = 'neutral',
  icon,
  children,
  className = '',
  'aria-label': ariaLabel,
}: BadgeProps) {
  if (variant === 'dot') {
    return (
      <span
        role="status"
        aria-label={ariaLabel || 'Update available'}
        className={`inline-block h-2 w-2 rounded-full bg-accent-600 dark:bg-accent-300 ${className}`}
      />
    );
  }

  return (
    <span role="status" aria-label={ariaLabel} className={`${VARIANT_CLASSES[variant]} ${className}`}>
      {icon}
      {children}
    </span>
  );
}
