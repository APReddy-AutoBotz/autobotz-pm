import React, { useCallback, useMemo } from 'react';
import { cn } from '../../utils/cn';

interface StableTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  label?: string;
  error?: string;
  helperText?: string;
  onChange?: (value: string) => void;
}

export const StableTextarea: React.FC<StableTextareaProps> = React.memo(({
  label,
  error,
  helperText,
  className,
  id,
  value,
  onChange,
  ...props
}) => {
  const textareaId = useMemo(() => id || `stable-textarea-${Math.random().toString(36).substr(2, 9)}`, [id]);
  
  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange?.(e.currentTarget.value);
  }, [onChange]);

  // Ensure controlled textarea with stable value
  const stableValue = value ?? '';

  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={textareaId} className="block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        value={stableValue}
        onChange={handleChange}
        className={cn(
          'w-full px-3 py-2 border rounded-md shadow-sm transition-colors resize-vertical',
          'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500',
          'disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed',
          error ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300',
          className
        )}
        {...props}
      />
      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}
      {helperText && !error && (
        <p className="text-sm text-gray-500">{helperText}</p>
      )}
    </div>
  );
});

StableTextarea.displayName = 'StableTextarea';

export default StableTextarea;
