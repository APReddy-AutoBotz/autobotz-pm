import React, { forwardRef, useEffect, useState } from 'react';
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useLiveRegion } from '../../hooks/useAccessibility';

export interface ToastProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: 'info' | 'success' | 'warn' | 'error';
  title?: string;
  description?: string;
  duration?: number;
  onClose?: () => void;
  action?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * Enterprise Toast Component
 * 
 * A notification toast component with auto-dismiss, proper ARIA attributes,
 * and enterprise styling for different message types.
 */
export const Toast = forwardRef<HTMLDivElement, ToastProps>(
  ({ 
    type = 'info',
    title,
    description,
    duration = 5000,
    onClose,
    action,
    className,
    children,
    ...props 
  }, ref) => {
    const [isVisible, setIsVisible] = useState(true);
    const { announce } = useLiveRegion();

    // Announce toast content to screen readers
    useEffect(() => {
      const message = title ? `${title}${description ? `: ${description}` : ''}` : description || '';
      if (message) {
        const priority = type === 'error' ? 'high' : type === 'warn' ? 'medium' : 'low';
        announce(message, priority);
      }
    }, [title, description, type, announce]);

    // Auto-dismiss functionality
    useEffect(() => {
      if (duration > 0) {
        const timer = setTimeout(() => {
          setIsVisible(false);
          setTimeout(() => onClose?.(), 300); // Allow fade out animation
        }, duration);

        return () => clearTimeout(timer);
      }
    }, [duration, onClose]);

    // Handle manual close
    const handleClose = () => {
      setIsVisible(false);
      setTimeout(() => onClose?.(), 300); // Allow fade out animation
    };

    // Icon mapping
    const icons = {
      info: Info,
      success: CheckCircle,
      warn: AlertTriangle,
      error: AlertCircle
    };

    const Icon = icons[type];

    // Variant styles using brand tokens
    const variantStyles = {
      info: {
        container: 'bg-brand-elevated/10 border-brand-elevated/20',
        icon: 'text-brand-primary',
        title: 'text-brand-primary',
        description: 'text-brand-gray'
      },
      success: {
        container: 'bg-state-success/10 border-state-success/20',
        icon: 'text-state-success',
        title: 'text-state-success',
        description: 'text-brand-surface'
      },
      warn: {
        container: 'bg-state-warn/10 border-state-warn/20',
        icon: 'text-state-warn',
        title: 'text-state-warn',
        description: 'text-brand-surface'
      },
      error: {
        container: 'bg-state-danger/10 border-state-danger/20',
        icon: 'text-state-danger',
        title: 'text-state-danger',
        description: 'text-brand-surface'
      }
    };

    const styles = variantStyles[type];

    return (
      <div
        ref={ref}
        className={cn(
          // Base styles
          'relative flex items-start gap-3 p-4 rounded-xl2 border shadow-elev-1',
          'bg-white backdrop-blur-sm transition-all duration-300',
          'max-w-md w-full',
          
          // Variant styles
          styles.container,
          
          // Animation states
          isVisible 
            ? 'animate-slide-down opacity-100 translate-y-0' 
            : 'opacity-0 translate-y-2 pointer-events-none',
          
          className
        )}
        role={type === 'error' ? 'alert' : 'status'}
        aria-live={type === 'error' ? 'assertive' : 'polite'}
        aria-atomic="true"
        {...props}
      >
        {/* Icon */}
        <Icon className={cn('h-5 w-5 flex-shrink-0 mt-0.5', styles.icon)} />
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          {title && (
            <div className={cn('font-semibold text-sm mb-1', styles.title)}>
              {title}
            </div>
          )}
          
          {description && (
            <div className={cn('text-sm', styles.description)}>
              {description}
            </div>
          )}
          
          {children && (
            <div className="mt-2">
              {children}
            </div>
          )}
          
          {action && (
            <div className="mt-3">
              {action}
            </div>
          )}
        </div>
        
        {/* Close button */}
        {onClose && (
          <button
            type="button"
            onClick={handleClose}
            className={cn(
              'flex-shrink-0 rounded-lg p-1 transition-colors duration-fast',
              'text-brand-gray hover:text-brand-primary hover:bg-brand-gray/10',
              'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2'
            )}
            aria-label={`Close ${type} notification${title ? `: ${title}` : ''}`}
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close notification</span>
          </button>
        )}
      </div>
    );
  }
);

/**
 * Toast Container Component
 * 
 * Container for positioning toasts in the top-right corner.
 */
export const ToastContainer = forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        'fixed top-4 right-4 z-50 flex flex-col gap-2',
        'pointer-events-none',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
});

Toast.displayName = 'Toast';
ToastContainer.displayName = 'ToastContainer';

export default Toast;