import React, { forwardRef } from 'react';
import { cn } from '../../utils/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'outlined';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Enterprise Card Component
 * 
 * A flexible card component with consistent elevation, borders, and spacing
 * following the enterprise design system.
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ variant = 'default', padding = 'md', className, children, ...props }, ref) => {
    // Base card styles
    const baseStyles = [
      'bg-white rounded-xl2 transition-all duration-base',
      'border border-brand-gray/20'
    ];

    // Variant styles
    const variantStyles = {
      default: 'shadow-elev-1 hover:shadow-elev-2',
      elevated: 'shadow-elev-2 hover:shadow-elev-2',
      outlined: 'shadow-none border-brand-gray/30 hover:border-brand-gray/50'
    };

    // Padding styles
    const paddingStyles = {
      none: '',
      sm: 'p-4',
      md: 'p-6', 
      lg: 'p-8'
    };

    const cardClasses = cn(
      baseStyles,
      variantStyles[variant],
      paddingStyles[padding],
      className
    );

    return (
      <div ref={ref} className={cardClasses} {...props}>
        {children}
      </div>
    );
  }
);

/**
 * Card Header Component
 * 
 * Provides consistent header styling and spacing within cards.
 */
export const CardHeader = forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div 
        ref={ref} 
        className={cn('flex flex-col space-y-1.5 pb-4', className)} 
        {...props}
      >
        {children}
      </div>
    );
  }
);

/**
 * Card Content Component
 * 
 * Main content area of the card with appropriate spacing.
 */
export const CardContent = forwardRef<HTMLDivElement, CardContentProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div ref={ref} className={cn('', className)} {...props}>
        {children}
      </div>
    );
  }
);

/**
 * Card Footer Component
 * 
 * Footer area for actions and additional content.
 */
export const CardFooter = forwardRef<HTMLDivElement, CardFooterProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div 
        ref={ref} 
        className={cn('flex items-center pt-4', className)} 
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';
CardHeader.displayName = 'CardHeader';
CardContent.displayName = 'CardContent';
CardFooter.displayName = 'CardFooter';

export default Card;