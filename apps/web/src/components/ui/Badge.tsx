import React, { forwardRef } from 'react';
import { cn } from '../../utils/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warn' | 'danger' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

/**
 * Enterprise Badge Component
 * 
 * A versatile badge component for displaying status, priorities, and labels
 * using the enterprise design system tokens.
 */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ variant = 'default', size = 'md', className, children, ...props }, ref) => {
    // Base badge styles
    const baseStyles = [
      'inline-flex items-center justify-center',
      'font-medium rounded-full border',
      'whitespace-nowrap select-none',
      'transition-colors duration-fast'
    ];

    // Variant styles using brand tokens
    const variantStyles = {
      default: [
        'bg-brand-gray/10 text-brand-gray border-brand-gray/20',
        'hover:bg-brand-gray/20'
      ],
      success: [
        'bg-state-success/10 text-state-success border-state-success/20',
        'hover:bg-state-success/20'
      ],
      warn: [
        'bg-state-warn/10 text-state-warn border-state-warn/20',
        'hover:bg-state-warn/20'
      ],
      danger: [
        'bg-state-danger/10 text-state-danger border-state-danger/20',
        'hover:bg-state-danger/20'
      ],
      secondary: [
        'bg-brand-elevated/10 text-brand-primary border-brand-elevated/20',
        'hover:bg-brand-elevated/20'
      ]
    };

    // Size styles
    const sizeStyles = {
      sm: 'px-2 py-0.5 text-xs min-h-[20px]',
      md: 'px-2.5 py-1 text-sm min-h-[24px]',
      lg: 'px-3 py-1.5 text-base min-h-[28px]'
    };

    const badgeClasses = cn(
      baseStyles,
      variantStyles[variant],
      sizeStyles[size],
      className
    );

    return (
      <span ref={ref} className={badgeClasses} {...props}>
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';

export default Badge;