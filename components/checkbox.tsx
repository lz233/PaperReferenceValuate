import { CheckSquare, Square } from 'lucide-react';

interface CheckboxProps {
  checked: boolean;
  onChange?: () => void;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function Checkbox({
  checked,
  onChange,
  label,
  size = 'sm',
  className = '',
}: CheckboxProps) {
  const iconClass = size === 'md' ? 'w-5 h-5' : 'w-4 h-4';
  const Icon = checked ? CheckSquare : Square;

  if (onChange) {
    return (
      <button
        onClick={onChange}
        className={`flex items-center gap-1.5 text-sm text-md-on-surface-variant hover:text-md-on-surface transition-colors ${className}`}
      >
        <Icon className={iconClass} />
        {label && <span>{label}</span>}
      </button>
    );
  }

  return (
    <div className={`flex items-center text-md-primary ${className}`}>
      <Icon className={iconClass} />
      {label && <span className="ml-1.5">{label}</span>}
    </div>
  );
}
