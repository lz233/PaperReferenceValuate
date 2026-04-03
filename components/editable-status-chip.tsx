import React, { useRef } from 'react';
import { type ChipColor, getStatusChipColors } from './status-chip';

interface EditableStatusChipProps {
  value: string;
  color?: ChipColor;
  allowWrap?: boolean;
  onChange: (newValue: string) => void;
}

export function EditableStatusChip({ value, color = 'default', allowWrap = false, onChange }: EditableStatusChipProps) {
  const colorClasses = getStatusChipColors(color);
  const spanRef = useRef<HTMLSpanElement>(null);

  const handleBlur = () => {
    if (spanRef.current) {
        const newValue = spanRef.current.innerText.trim();
        if (newValue !== value) {
            onChange(newValue);
        }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    }
  };

  return (
    <span
      ref={spanRef}
      contentEditable
      suppressContentEditableWarning
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={`inline-block px-2.5 py-1 text-xs font-medium border outline-none focus:ring-2 focus:ring-md-primary/50 transition-shadow ${allowWrap ? 'rounded-xl break-words' : 'rounded-full'} ${colorClasses}`}
      style={{ minWidth: '30px', cursor: 'text', whiteSpace: allowWrap ? 'normal' : 'nowrap' }}
    >
      {value}
    </span>
  );
}
