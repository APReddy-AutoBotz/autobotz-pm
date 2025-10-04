import React, { forwardRef, useCallback, useRef, useEffect } from 'react';

export interface SimpleInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  error?: boolean;
}

export const SimpleInput = forwardRef<HTMLInputElement, SimpleInputProps>(
  ({ value, onChange, error, className = '', ...props }, ref) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const isFocusedRef = useRef(false);
    const cursorPositionRef = useRef<number>(0);

    // Combine refs
    useEffect(() => {
      if (ref) {
        if (typeof ref === 'function') {
          ref(inputRef.current);
        } else {
          ref.current = inputRef.current;
        }
      }
    }, [ref]);

    const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = event.target.value;
      const cursorPos = event.target.selectionStart || 0;
      
      // Save cursor position
      cursorPositionRef.current = cursorPos;
      
      // Call onChange with just the value
      onChange(newValue);
    }, [onChange]);

    const handleFocus = useCallback(() => {
      isFocusedRef.current = true;
    }, []);

    const handleBlur = useCallback(() => {
      isFocusedRef.current = false;
    }, []);

    // Restore cursor position after value changes
    useEffect(() => {
      const input = inputRef.current;
      if (input && isFocusedRef.current && document.activeElement === input) {
        const cursorPos = Math.min(cursorPositionRef.current, value.length);
        input.setSelectionRange(cursorPos, cursorPos);
      }
    }, [value]);

    const inputClassName = [
      'block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400',
      'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500',
      'sm:text-sm',
      error ? 'border-red-300 text-red-900' : 'border-gray-300 text-gray-900',
      className
    ].filter(Boolean).join(' ');

    return (
      <input
        {...props}
        ref={inputRef}
        value={value}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className={inputClassName}
      />
    );
  }
);

SimpleInput.displayName = 'SimpleInput';