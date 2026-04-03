import React from 'react';
import { type ChipColor, getStatusChipColors } from './status-chip';

interface SelectableOption<T> {
  label: string;
  value: T;
  color?: ChipColor;
}

interface SelectableStatusChipProps<T> {
  value: T;
  options: SelectableOption<T>[];
  onChange: (newValue: T) => void;
}

export function SelectableStatusChip<T>({ value, options, onChange }: SelectableStatusChipProps<T>) {
  // Find current option by matching value
  const currentIndex = options.findIndex(opt => opt.value === value);
  const currentOption = currentIndex !== -1 ? options[currentIndex] : options[0];
  
  const colorClasses = getStatusChipColors(currentOption?.color || 'default');

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (options.length <= 1) return;
    
    // Cycle to next option
    const nextIndex = (currentIndex + 1) % options.length;
    onChange(options[nextIndex].value);
  };

  if (!currentOption) return null;

  return (
    <span
      onClick={handleClick}
      className={`inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-full border cursor-pointer hover:opacity-80 transition-opacity select-none ${colorClasses}`}
      title="Click to toggle status"
    >
      {currentOption.label}
    </span>
  );
}
