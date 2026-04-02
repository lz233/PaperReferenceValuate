import React from 'react';

export type ChipColor = 'primary' | 'success' | 'error' | 'secondary' | 'gray' | 'default';

interface StatusChipProps {
  label: string;
  color?: ChipColor;
}

export function StatusChip({ label, color = 'default' }: StatusChipProps) {
  let colorClasses = '';

  switch (color) {
    case 'success':
      colorClasses = 'bg-md-tertiary-container text-md-on-tertiary-container border-md-tertiary/20';
      break;
    case 'error':
      colorClasses = 'bg-md-error-container text-md-on-error-container border-md-error/20';
      break;
    case 'primary':
      colorClasses = 'bg-md-primary-container text-md-on-primary-container border-md-primary/20';
      break;
    case 'secondary':
      colorClasses = 'bg-md-secondary-container text-md-on-secondary-container border-md-secondary/20';
      break;
    case 'gray':
      colorClasses = 'bg-md-surface-variant/60 text-md-on-surface-variant border-md-outline-variant/30';
      break;
    case 'default':
    default:
      colorClasses = 'bg-md-surface-variant text-md-on-surface-variant border-md-outline/20';
      break;
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-full border ${colorClasses}`}>
      {label}
    </span>
  );
}
