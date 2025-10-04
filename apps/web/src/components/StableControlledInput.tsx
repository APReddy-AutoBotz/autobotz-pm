import React, { forwardRef, useCallback } from 'react';
import { Input, type InputProps } from './ui/Input';

/**
 * Stable Controlled Input Component
 * 
 * Ensures proper controlled input patterns with stable value handling
 * Prevents uncontrolled/controlled component flips
 */
export interface StableControlledInputProps extends Omit<InputProps, 'value' | 'onChange'> {
  value: string | null | undefined;
  onChange: (value: string) => void;
  preventUncontrolledFlip?: boolean;
}

export const StableControlledInput = forwardRef<HTMLInputElement, StableControlledInputProps>(
  ({ value, onChange, preventUncontrolledFlip = true, ...props }, ref) => {
    // Ensure value is always a string to prevent uncontrolled/controlled flips
    const stableValue = preventUncontrolledFlip ? (value ?? '') : value;

    // Stable onChange handler
    const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
      onChange(e.currentTarget.value);
    }, [onChange]);

    return (
      <Input
        ref={ref}
        value={stableValue}
        onChange={handleChange}
        {...props}
      />
    );
  }
);

StableControlledInput.displayName = 'StableControlledInput';

/**
 * Stable Controlled Textarea Component
 */
export interface StableControlledTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string | null | undefined;
  onChange: (value: string) => void;
  preventUncontrolledFlip?: boolean;
}

export const StableControlledTextarea = forwardRef<HTMLTextAreaElement, StableControlledTextareaProps>(
  ({ value, onChange, preventUncontrolledFlip = true, className, ...props }, ref) => {
    // Ensure value is always a string to prevent uncontrolled/controlled flips
    const stableValue = preventUncontrolledFlip ? (value ?? '') : value;

    // Stable onChange handler
    const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onChange(e.currentTarget.value);
    }, [onChange]);

    return (
      <textarea
        ref={ref}
        value={stableValue}
        onChange={handleChange}
        className={`block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm ${className || ''}`}
        {...props}
      />
    );
  }
);

StableControlledTextarea.displayName = 'StableControlledTextarea';

/**
 * Stable Controlled Select Component
 */
export interface StableControlledSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  value: string | null | undefined;
  onChange: (value: string) => void;
  preventUncontrolledFlip?: boolean;
  children: React.ReactNode;
}

export const StableControlledSelect = forwardRef<HTMLSelectElement, StableControlledSelectProps>(
  ({ value, onChange, preventUncontrolledFlip = true, className, children, ...props }, ref) => {
    // Ensure value is always a string to prevent uncontrolled/controlled flips
    const stableValue = preventUncontrolledFlip ? (value ?? '') : value;

    // Stable onChange handler
    const handleChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
      onChange(e.currentTarget.value);
    }, [onChange]);

    return (
      <select
        ref={ref}
        value={stableValue}
        onChange={handleChange}
        className={`block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm ${className || ''}`}
        {...props}
      >
        {children}
      </select>
    );
  }
);

StableControlledSelect.displayName = 'StableControlledSelect';