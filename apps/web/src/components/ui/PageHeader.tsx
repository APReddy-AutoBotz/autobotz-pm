import React, { forwardRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface BreadcrumbsProps extends React.HTMLAttributes<HTMLNavElement> {
  items: BreadcrumbItem[];
}

/**
 * Enterprise Page Header Component
 * 
 * Standardized page header with title, subtitle, breadcrumbs, and action slots
 * following the enterprise design system.
 */
export const PageHeader = forwardRef<HTMLDivElement, PageHeaderProps>(
  ({ 
    title, 
    subtitle, 
    breadcrumbs, 
    actions, 
    className, 
    children, 
    ...props 
  }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'border-b border-brand-gray/20 bg-white',
          className
        )}
        {...props}
      >
        <div className="px-6 py-6">
          {/* Breadcrumbs */}
          {breadcrumbs && breadcrumbs.length > 0 && (
            <Breadcrumbs items={breadcrumbs} className="mb-4" />
          )}
          
          {/* Header Content */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-bold text-brand-primary mb-2">
                {title}
              </h1>
              {subtitle && (
                <p className="text-brand-gray text-base">
                  {subtitle}
                </p>
              )}
            </div>
            
            {/* Actions */}
            {actions && (
              <div className="flex items-center gap-3 flex-shrink-0">
                {actions}
              </div>
            )}
          </div>
          
          {/* Additional Content */}
          {children && (
            <div className="mt-6">
              {children}
            </div>
          )}
        </div>
      </div>
    );
  }
);

/**
 * Breadcrumbs Component
 * 
 * Navigation breadcrumbs with proper ARIA attributes and keyboard support.
 */
export const Breadcrumbs = forwardRef<HTMLElement, BreadcrumbsProps>(
  ({ items, className, ...props }, ref) => {
    return (
      <nav
        ref={ref}
        aria-label="Breadcrumb"
        className={cn('flex items-center space-x-1 text-sm', className)}
        {...props}
      >
        <ol className="flex items-center space-x-1">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            
            return (
              <li key={item.href || item.label || `breadcrumb-${index}`} className="flex items-center">
                {index > 0 && (
                  <ChevronRight className="h-4 w-4 text-brand-gray/50 mx-1" />
                )}
                
                {isLast ? (
                  <span 
                    className="text-brand-primary font-medium"
                    aria-current="page"
                  >
                    {item.label}
                  </span>
                ) : item.href ? (
                  <a
                    href={item.href}
                    className={cn(
                      'text-brand-gray hover:text-brand-primary transition-colors duration-fast',
                      'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 rounded'
                    )}
                  >
                    {item.label}
                  </a>
                ) : item.onClick ? (
                  <button
                    type="button"
                    onClick={item.onClick}
                    className={cn(
                      'text-brand-gray hover:text-brand-primary transition-colors duration-fast',
                      'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 rounded'
                    )}
                  >
                    {item.label}
                  </button>
                ) : (
                  <span className="text-brand-gray">
                    {item.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    );
  }
);

PageHeader.displayName = 'PageHeader';
Breadcrumbs.displayName = 'Breadcrumbs';

export default PageHeader;