import React, { forwardRef } from 'react';
import { Check, Minus } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  helperText?: string;
  error?: string;
  indeterminate?: boolean;
}

/**
 * Enterprise Checkbox Component
 * 
 * A fully accessible checkbox component with support for indeterminate state,
 * proper keyboard navigation, and enterprise styling.
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ 
    label,
    helperText,
    error,
    indeterminate = false,
    disabled = false,
    checked,
    className,
    id,
    ...props 
  }, ref) => {
    // Generate unique ID if not provided
    const checkboxId = id || `checkbox-${Math.random().toString(36).substr(2, 9)}`;
    const helperTextId = `${checkboxId}-helper`;
    const errorId = `${checkboxId}-error`;
    
    // Determine visual state
    const isChecked = indeterminate ? false : checked;
    const showCheck = isChecked && !indeterminate;
    const showMinus = indeterminate;
    
    // Base checkbox styles
    const baseStyles = [
      // Layout and sizing
      'h-4 w-4 rounded border-2 transition-all duration-fast',
      'flex items-center justify-center flex-shrink-0',
      
      // Focus and interaction
      'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2',
      'cursor-pointer disabled:cursor-not-allowed',
      
      // Accessibility
      'focus-visible:ring-2 focus-visible:ring-brand-accent'
    ];
    
    // State styles
    const stateStyles = error
      ? 'border-state-danger'
      : isChecked || indeterminate
        ? 'border-brand-accent bg-brand-accent text-white'
        : 'border-brand-gray/50 bg-white hover:border-brand-gray';
    
    // Disabled styles
    const disabledStyles = disabled
      ? 'opacity-50 cursor-not-allowed'
      : '';
    
    const checkboxClasses = cn(
      baseStyles,
      stateStyles,
      disabledStyles
    );

    return (
      <div className={cn('flex items-start gap-3', className)}>
        {/* Hidden native checkbox for accessibility */}
        <input
          ref={ref}
          id={checkboxId}
          type="checkbox"
          checked={isChecked}
          disabled={disabled}
          className="sr-only"
          aria-describedby={cn(
            helperText && helperTextId,
            error && errorId
          )}
          aria-invalid={error ? 'true' : 'false'}
          {...props}
        />
        
        {/* Custom checkbox visual */}
        <label
          htmlFor={checkboxId}
          className={checkboxClasses}
          aria-hidden="true"
        >
          {showCheck && (
            <Check className="h-3 w-3" strokeWidth={3} />
          )}
          {showMinus && (
            <Minus className="h-3 w-3" strokeWidth={3} />
          )}
        </label>
        
        {/* Label and helper text */}
        {(label || helperText || error) && (
          <div className="flex-1 min-w-0">
            {label && (
              <label
                htmlFor={checkboxId}
                className={cn(
                  'block text-sm font-medium cursor-pointer transition-colors duration-fast',
                  error ? 'text-state-danger' : 'text-brand-primary',
                  disabled && 'opacity-50 cursor-not-allowed'
                )}
              >
                {label}
              </label>
            )}
            
            {(helperText || error) && (
              <div className="mt-1">
                {error ? (
                  <p 
                    id={errorId}
                    className="text-sm text-state-danger"
                    role="alert"
                    aria-live="polite"
                  >
                    {error}
                  </p>
                ) : helperText ? (
                  <p 
                    id={helperTextId}
                    className="text-sm text-brand-gray"
                  >
                    {helperText}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';

export default Checkbox;