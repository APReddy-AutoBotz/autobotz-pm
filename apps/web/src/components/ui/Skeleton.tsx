import React, { forwardRef } from 'react';
import { cn } from '../../utils/cn';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
  lines?: number;
}

/**
 * Enterprise Skeleton Component
 * 
 * Loading placeholder component with shimmer animation
 * following the enterprise design system.
 */
export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(
  ({ 
    variant = 'rectangular',
    width,
    height,
    lines = 1,
    className,
    style,
    ...props 
  }, ref) => {
    // Base skeleton styles with shimmer animation
    const baseStyles = [
      'bg-brand-gray/10 animate-pulse relative overflow-hidden',
      'before:absolute before:inset-0',
      'before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent',
      'before:animate-shimmer'
    ];

    // Variant styles
    const variantStyles = {
      text: 'h-4 rounded',
      circular: 'rounded-full aspect-square',
      rectangular: 'rounded-lg'
    };

    // Handle multiple text lines
    if (variant === 'text' && lines > 1) {
      return (
        <div ref={ref} className={cn('space-y-2', className)} {...props}>
          {Array.from({ length: lines }, (_, index) => (
            <div
              key={`skeleton-line-${index}`}
              className={cn(
                baseStyles,
                variantStyles.text,
                // Make last line shorter for more realistic appearance
                index === lines - 1 && 'w-3/4'
              )}
              style={{
                width: index === lines - 1 ? '75%' : width,
                height,
                ...style
              }}
            />
          ))}
        </div>
      );
    }

    return (
      <div
        ref={ref}
        className={cn(
          baseStyles,
          variantStyles[variant],
          className
        )}
        style={{
          width,
          height,
          ...style
        }}
        {...props}
      />
    );
  }
);

/**
 * Skeleton Card Component
 * 
 * Pre-built skeleton for card layouts.
 */
export const SkeletonCard = forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        'p-6 bg-white rounded-xl2 border border-brand-gray/20 shadow-elev-1',
        className
      )}
      {...props}
    >
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center space-x-3">
          <Skeleton variant="circular" width={40} height={40} />
          <div className="space-y-2 flex-1">
            <Skeleton variant="text" width="60%" />
            <Skeleton variant="text" width="40%" />
          </div>
        </div>
        
        {/* Content */}
        <div className="space-y-2">
          <Skeleton variant="text" lines={3} />
        </div>
        
        {/* Footer */}
        <div className="flex justify-between items-center">
          <Skeleton variant="text" width="30%" />
          <Skeleton variant="rectangular" width={80} height={32} />
        </div>
      </div>
    </div>
  );
});

/**
 * Skeleton Table Component
 * 
 * Pre-built skeleton for table layouts.
 */
export const SkeletonTable = forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { rows?: number; columns?: number }
>(({ rows = 5, columns = 4, className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn('space-y-4', className)}
      {...props}
    >
      {/* Header */}
      <div className="flex space-x-4">
        {Array.from({ length: columns }, (_, index) => (
          <Skeleton key={`table-header-${index}`} variant="text" width="100%" height={20} />
        ))}
      </div>
      
      {/* Rows */}
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, rowIndex) => (
          <div key={`table-row-${rowIndex}`} className="flex space-x-4">
            {Array.from({ length: columns }, (_, colIndex) => (
              <Skeleton 
                key={`table-cell-${rowIndex}-${colIndex}`} 
                variant="text" 
                width="100%" 
                height={16}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});

Skeleton.displayName = 'Skeleton';
SkeletonCard.displayName = 'SkeletonCard';
SkeletonTable.displayName = 'SkeletonTable';

export default Skeleton;