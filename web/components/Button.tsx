'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/ui';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

/**
 * The only button in the app. Four variants, two sizes, one focus ring.
 * Contrast: primary is near-black on white (16.8:1) and near-white on black
 * in dark mode (18:1); secondary and ghost use --ink on --surface (16.8:1 /
 * 15.6:1); danger uses --danger (6.5:1 light, 7.0:1 dark). All above 4.5:1.
 */
const base =
  'inline-flex items-center justify-center gap-2 rounded-field font-medium whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-canvas hover:bg-ink/85',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-surface-2',
  ghost: 'bg-transparent text-ink-2 hover:bg-fill hover:text-ink',
  danger: 'border border-transparent bg-danger-soft text-danger hover:border-danger/40',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-meta',
  md: 'h-10 px-4 text-meta',
};

export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', extra?: string) {
  return cn(base, variants[variant], sizes[size], extra);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: ReactNode;
}

export function Button({ variant = 'secondary', size = 'md', className, children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}
