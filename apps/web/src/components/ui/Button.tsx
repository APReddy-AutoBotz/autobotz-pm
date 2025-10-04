import React, { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ComponentType<{ className?: string }>;
  rightIcon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  // Accessibility props
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-pressed'?: boolean;
  'aria-expanded'?: boolean;
}

/**
 * Enterprise Button Component
 * 
 * A comprehensive button component that follows the enterprise design system.
 * Supports multiple variants, sizes, loading states, and accessibility features.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ 
    variant = 'primary', 
    size = 'md', 
    loading = false,
    disabled = false,
    leftIcon: LeftIcon,
    rightIcon: RightIcon,
    children,
    className,
    'aria-label': ariaLabel,
    'aria-describedby': ariaDescribedBy,
    'aria-pressed': ariaPressed,
    'aria-expanded': ariaExpanded,
    ...props 
  }, ref) => {
    const isDisabled = disabled || loading;
    
    // Determine if this is an icon-only button
    const isIconOnly = !children || (typeof children === 'string' && children.trim() === '');
    
    // Generate accessible name for icon-only buttons
    const getAccessibleName = (): string | undefined => {
      if (ariaLabel) return ariaLabel;
      if (isIconOnly && (LeftIcon || RightIcon)) {
        // Provide default labels for common icon patterns
        if (loading) return 'Loading';
        return 'Button'; // Fallback - should be overridden with specific aria-label
      }
      return undefined;
    };

    // Base button styles
    const baseStyles = [
      // Layout and typography
      'inline-flex items-center justify-center gap-2',
      'font-medium text-sm leading-none',
      'rounded-xl2 border transition-all duration-fast',
      'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2',
      'disabled:opacity-50 disabled:cursor-not-allowed',
      'touch-target', // Ensures 44px minimum touch target
      
      // Prevent text selection and improve UX
      'select-none whitespace-nowrap',
      
      // Accessibility
      'focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2'
    ];

    // Variant styles
    const variantStyles = {
      primary: [
        'bg-brand-accent text-brand-primary border-brand-accent',
        'hover:bg-brand-accent/90 hover:shadow-elev-1',
        'active:bg-brand-accent/80 active:scale-[0.98]',
        'disabled:hover:bg-brand-accent disabled:hover:shadow-none'
      ],
      secondary: [
        'bg-transparent text-brand-primary border-brand-elevated',
        'hover:bg-brand-elevated hover:shadow-elev-1',
        'active:bg-brand-elevated/80 active:scale-[0.98]',
        'disabled:hover:bg-transparent disabled:hover:shadow-none'
      ],
      ghost: [
        'bg-transparent text-brand-gray border-transparent',
        'hover:bg-brand-gray/10 hover:text-brand-primary',
        'active:bg-brand-gray/20 active:scale-[0.98]',
        'disabled:hover:bg-transparent disabled:hover:text-brand-gray'
      ],
      danger: [
        'bg-state-danger text-white border-state-danger',
        'hover:bg-state-danger/90 hover:shadow-elev-1',
        'active:bg-state-danger/80 active:scale-[0.98]',
        'disabled:hover:bg-state-danger disabled:hover:shadow-none'
      ]
    };

    // Size styles
    const sizeStyles = {
      sm: 'px-3 py-2 text-xs min-h-[36px]',
      md: 'px-4 py-3 text-sm min-h-[44px]', // 48px total with border
      lg: 'px-6 py-4 text-base min-h-[52px]'
    };

    // Icon size mapping
    const iconSizes = {
      sm: 'h-3 w-3',
      md: 'h-4 w-4', 
      lg: 'h-5 w-5'
    };

    const buttonClasses = cn(
      baseStyles,
      variantStyles[variant],
      sizeStyles[size],
      className
    );

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={buttonClasses}
        aria-label={getAccessibleName()}
        aria-describedby={ariaDescribedBy}
        aria-pressed={ariaPressed}
        aria-expanded={ariaExpanded}
        aria-busy={loading}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className={cn('animate-spin', iconSizes[size])} />
            {children}
          </>
        ) : (
          <>
            {LeftIcon && (
              <LeftIcon className={cn(iconSizes[size], 'flex-shrink-0')} />
            )}
            {children}
            {RightIcon && (
              <RightIcon className={cn(iconSizes[size], 'flex-shrink-0')} />
            )}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;