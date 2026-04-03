import React from 'react';

export type ChipColor = 'primary' | 'success' | 'error' | 'warning' | 'secondary' | 'gray' | 'default';

interface StatusChipProps {
  label: string;
  color?: ChipColor;
}

export function getStatusChipColors(color: ChipColor): string {
  switch (color) {
    case 'success':
      return 'bg-md-tertiary-container text-md-on-tertiary-container border-md-tertiary/20';
    case 'error':
      return 'bg-md-error-container text-md-on-error-container border-md-error/20';
    case 'warning':
      return 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 border-amber-500/20 dark:border-amber-500/30';
    case 'primary':
      return 'bg-md-primary-container text-md-on-primary-container border-md-primary/20';
    case 'secondary':
      return 'bg-md-secondary-container text-md-on-secondary-container border-md-secondary/20';
    case 'gray':
      return 'bg-md-surface-variant/60 text-md-on-surface-variant border-md-outline-variant/30';
    case 'default':
    default:
      return 'bg-md-surface-variant text-md-on-surface-variant border-md-outline/20';
  }
}

export function StatusChip({ label, color = 'default' }: StatusChipProps) {
  const colorClasses = getStatusChipColors(color);

  return (
    <span className={`inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-full border ${colorClasses}`}>
      {label}
    </span>
  );
}
