import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: ReactNode;
  children?: ReactNode;
}

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-accent-300';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-accent-600 px-4 py-2.5 text-sm text-white hover:bg-accent-500 disabled:bg-ink-200 disabled:text-ink-500 dark:bg-accent-500 dark:hover:bg-accent-600 dark:disabled:bg-ink-800 dark:disabled:text-ink-400',
  secondary:
    'border border-ink-250 bg-white px-4 py-2.5 text-sm text-ink-900 hover:bg-ink-100 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100 dark:hover:bg-ink-800',
  icon: 'h-10 w-10 border border-ink-250 bg-white text-ink-900 hover:bg-ink-100 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100 dark:hover:bg-ink-800',
};

export function Button({
  variant = 'primary',
  icon,
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props}>
      {icon}
      {children}
    </button>
  );
}
