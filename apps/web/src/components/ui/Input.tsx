import React, { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: React.ComponentType<{ className?: string }>;
  rightIcon?: React.ComponentType<{ className?: string }>;
  showPasswordToggle?: boolean;
}

/**
 * Enterprise Input Component
 * 
 * A comprehensive input component with Material Design-inspired states,
 * proper accessibility, and enterprise styling using brand tokens.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ 
    label,
    helperText,
    error,
    leftIcon: LeftIcon,
    rightIcon: RightIcon,
    showPasswordToggle = false,
    type = 'text',
    disabled = false,
    className,
    id,
    ...props 
  }, ref) => {
    const [showPassword, setShowPassword] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    
    // Generate unique ID if not provided
    const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;
    const helperTextId = `${inputId}-helper`;
    const errorId = `${inputId}-error`;
    
    // Determine actual input type
    const inputType = showPasswordToggle && type === 'password' 
      ? (showPassword ? 'text' : 'password')
      : type;
    
    // Determine if we should show the password toggle
    const shouldShowPasswordToggle = showPasswordToggle && type === 'password';
    
    // Base input styles
    const baseInputStyles = [
      // Layout and sizing
      'w-full px-4 py-3 text-sm',
      'border rounded-lg transition-colors duration-fast',
      
      // Typography and appearance
      'bg-white text-brand-surface placeholder-brand-gray/60',
      'font-normal leading-normal',
      
      // Focus and interaction states
      'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-brand-accent',
      'disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-brand-gray/5',
      
      // Prevent iOS zoom
      'text-base sm:text-sm',
      
      // Accessibility
      'focus-visible:ring-2 focus-visible:ring-brand-accent'
    ];
    
    // State-dependent styles
    const stateStyles = error 
      ? 'border-state-danger bg-state-danger/5 focus:ring-state-danger focus:border-state-danger'
      : isFocused
        ? 'border-brand-accent'
        : 'border-brand-gray/30 hover:border-brand-gray/50';
    
    // Icon padding adjustments
    const paddingStyles = cn(
      LeftIcon && 'pl-10',
      (RightIcon || shouldShowPasswordToggle) && 'pr-10'
    );
    
    const inputClasses = cn(
      baseInputStyles,
      stateStyles,
      paddingStyles,
      className
    );

    return (
      <div className="w-full">
        {/* Label */}
        {label && (
          <label 
            htmlFor={inputId}
            className={cn(
              'block text-sm font-medium mb-2 transition-colors duration-fast',
              error ? 'text-state-danger' : 'text-brand-primary'
            )}
          >
            {label}
          </label>
        )}
        
        {/* Input Container */}
        <div className="relative">
          {/* Left Icon */}
          {LeftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <LeftIcon className={cn(
                'h-4 w-4 transition-colors duration-fast',
                error ? 'text-state-danger' : 
                isFocused ? 'text-brand-accent' : 'text-brand-gray'
              )} />
            </div>
          )}
          
          {/* Input Element */}
          <input
            ref={ref}
            id={inputId}
            type={inputType}
            disabled={disabled}
            className={inputClasses}
            onFocus={(e) => {
              setIsFocused(true);
              props.onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              props.onBlur?.(e);
            }}
            aria-describedby={cn(
              helperText && helperTextId,
              error && errorId
            )}
            aria-invalid={error ? 'true' : 'false'}
            {...props}
            value={props.value ?? ''}
          />
          
          {/* Right Icon or Password Toggle */}
          {(RightIcon || shouldShowPasswordToggle) && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
              {shouldShowPasswordToggle ? (
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={cn(
                    'text-brand-gray hover:text-brand-primary transition-colors duration-fast',
                    'focus:outline-none focus:text-brand-primary',
                    disabled && 'opacity-50 cursor-not-allowed'
                  )}
                  disabled={disabled}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              ) : RightIcon ? (
                <RightIcon className={cn(
                  'h-4 w-4 transition-colors duration-fast',
                  error ? 'text-state-danger' : 
                  isFocused ? 'text-brand-accent' : 'text-brand-gray'
                )} />
              ) : null}
            </div>
          )}
        </div>
        
        {/* Helper Text or Error Message */}
        {(helperText || error) && (
          <div className="mt-2">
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
    );
  }
);

Input.displayName = 'Input';

export default Input;