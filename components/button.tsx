interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    children: React.ReactNode;
    variant?: 'primary' | 'secondary' | 'error';
    className?: string;
}

export function Button({children, variant = 'primary', className,  ...props }: ButtonProps) {
    const baseClasses = "rounded-full px-6 py-2.5 font-medium transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ";
    const styleMap: Record<NonNullable<ButtonProps['variant']>, string> = {
        primary: "bg-md-primary hover:bg-md-primary-variant text-md-on-primary",
        secondary: "bg-md-secondary hover:bg-md-secondary-variant text-md-on-secondary",
        error: "bg-md-error hover:bg-md-error/90 text-md-on-error",
    };
    const styleClasses = styleMap[variant ?? 'primary'];
    
    return (
        <button className={baseClasses + styleClasses + (className ? ' ' + className : '')} {...props}>
            {children}
        </button>
    );
}