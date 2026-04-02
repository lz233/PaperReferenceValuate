import React from 'react';

export type ProgressBarColor = 'green' | 'primary' | 'red' | 'gray';

interface MultiProgressBarProps {
    colors: ProgressBarColor[];
    counts: number[];
    className?: string;
}

export function MultiProgressBar({ colors, counts, className = '' }: MultiProgressBarProps) {
    const total = counts.reduce((sum, count) => sum + count, 0);

    const getColorClass = (color: ProgressBarColor) => {
        switch (color) {
            case 'green':
                return 'bg-md-tertiary';
            case 'primary': 
                return 'bg-md-primary';
            case 'red':
                return 'bg-md-error';
            case 'gray':
            default:
                return 'bg-md-surface-container-highest';
        }
    };

    if (total === 0) {
        return (
            <div className={`w-full h-2 bg-md-surface-variant rounded-full overflow-hidden ${className}`}></div>
        );
    }

    return (
        <div className={`w-full h-2 flex rounded-full overflow-hidden bg-md-surface-variant ${className}`}>
            {counts.map((count, index) => {
                const color = colors[index];
                if (!color || count === 0) return null;
                
                const percentage = (count / total) * 100;
                
                return (
                    <div
                        key={`${color}-${index}`}
                        className={`h-full ${getColorClass(color)} transition-all duration-500`}
                        style={{ width: `${percentage}%` }}
                        title={`${count} items (${percentage.toFixed(1)}%)`}
                    />
                );
            })}
        </div>
    );
}
