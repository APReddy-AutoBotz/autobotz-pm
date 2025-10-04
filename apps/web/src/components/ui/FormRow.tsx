import React, { memo } from 'react';
import { cn } from '../../utils/cn';

export interface FormRowProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  label?: string;
  error?: string;
  required?: boolean;
  helperText?: string;
}

/**
 * Memoized Form Row Component
 * 
 * A memoized form row component that prevents unnecessary re-renders
 * during typing and form interactions. Use this for heavy form rows
 * that contain multiple inputs or complex validation logic.
 */
const FormRowComponent: React.FC<FormRowProps> = ({
  children,
  label,
  error,
  required,
  helperText,
  className,
  ...props
}) => {
  return (
    <div
      className={cn('space-y-2', className)}
      {...props}
    >
      {/* Label */}
      {label && (
        <label className={cn(
          'block text-sm font-medium transition-colors duration-fast',
          error ? 'text-state-danger' : 'text-brand-primary'
        )}>
          {label}
          {required && <span className="text-state-danger ml-1">*</span>}
        </label>
      )}
      
      {/* Form Content */}
      <div className="space-y-1">
        {children}
        
        {/* Helper Text or Error Message */}
        {(helperText || error) && (
          <div className="mt-1">
            {error ? (
              <p 
                className="text-sm text-state-danger"
                role="alert"
                aria-live="polite"
              >
                {error}
              </p>
            ) : helperText ? (
              <p className="text-sm text-brand-gray">
                {helperText}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};

// Memoize the component to prevent unnecessary re-renders
export const FormRow = memo(FormRowComponent);

FormRow.displayName = 'FormRow';

export default FormRow;