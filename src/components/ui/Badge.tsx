import React from 'react';

export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'error';

export interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-container-high text-on-surface-variant border-outline-variant/60',
  success: 'bg-tertiary/15 text-tertiary border-tertiary/30',
  warning: 'bg-amber-500/15 text-amber-800 border-amber-500/30',
  error: 'bg-error/10 text-error border-error/30',
};

/**
 * Standardized pill badge primitive using light-surface design tokens.
 */
export function Badge({ variant = 'neutral', className = '', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      {children}
    </span>
  );
}
