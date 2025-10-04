import React, { forwardRef } from 'react';
import { clsx } from 'clsx';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { StableFocusInput, StableFocusTextarea } from './StableFocusInput';
import type { StableFocusInputRef, StableFocusTextareaRef } from './StableFocusInput';

// Form Container
export interface FormProps extends React.FormHTMLAttributes<HTMLFormElement> {
  children: React.ReactNode;
}

export const Form: React.FC<FormProps> = ({ children, className, ...props }) => {
  return (
    <form className={clsx('space-y-4', className)} {...props}>
      {children}
    </form>
  );
};

// Form Field Container
export interface FormFieldProps {
  children: React.ReactNode;
  error?: string | undefined;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({ children, error, className }) => {
  return (
    <div className={clsx('space-y-1', className)}>
      {children}
      {error && <FormError message={error} />}
    </div>
  );
};

// Form Label
export interface FormLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  children: React.ReactNode;
  required?: boolean;
}

export const FormLabel: React.FC<FormLabelProps> = ({ 
  children, 
  required, 
  className, 
  ...props 
}) => {
  return (
    <label 
      className={clsx(
        'block text-sm font-medium text-gray-700',
        className
      )} 
      {...props}
    >
      {children}
      {required && <span className="text-red-500 ml-1">*</span>}
    </label>
  );
};

// Form Input
export interface FormInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  error?: boolean;
  value?: string;
  onChange?: (value: string) => void;
  preventFocusLoss?: boolean;
  debugMode?: boolean;
}

export const FormInput = forwardRef<StableFocusInputRef, FormInputProps>(
  ({ className, error, value = '', onChange, preventFocusLoss = true, debugMode = false, onFocus, onBlur, ...props }, ref) => {
    const handleChange = (newValue: string) => {
      onChange?.(newValue);
    };

    const handleFocus = () => {
      if (onFocus && typeof onFocus === 'function') {
        // Create a synthetic event for compatibility
        const syntheticEvent = {
          target: { value },
          currentTarget: { value }
        } as React.FocusEvent<HTMLInputElement>;
        onFocus(syntheticEvent);
      }
    };

    const handleBlur = () => {
      if (onBlur && typeof onBlur === 'function') {
        // Create a synthetic event for compatibility
        const syntheticEvent = {
          target: { value },
          currentTarget: { value }
        } as React.FocusEvent<HTMLInputElement>;
        onBlur(syntheticEvent);
      }
    };

    // Remove conflicting props - they don't exist in the remaining props
    const stableProps = props;

    return (
      <StableFocusInput
        ref={ref}
        value={value}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        preventFocusLoss={preventFocusLoss}
        debugMode={debugMode}
        className={clsx(
          'block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm',
          error 
            ? 'border-red-300 text-red-900 placeholder-red-300 focus:ring-red-500 focus:border-red-500'
            : 'border-gray-300 text-gray-900',
          className
        )}
        {...stableProps}
      />
    );
  }
);

FormInput.displayName = 'FormInput';

// Form Password Input
export interface FormPasswordInputProps extends Omit<FormInputProps, 'type'> {
  showToggle?: boolean;
}

export const FormPasswordInput = forwardRef<HTMLInputElement, FormPasswordInputProps>(
  ({ className, error, showToggle = true, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false);

    return (
      <div className="relative">
        <input
          ref={ref}
          type={showPassword ? 'text' : 'password'}
          className={clsx(
            'block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm',
            showToggle && 'pr-10',
            error 
              ? 'border-red-300 text-red-900 placeholder-red-300 focus:ring-red-500 focus:border-red-500'
              : 'border-gray-300 text-gray-900',
            className
          )}
          {...props}
        />
        {showToggle && (
          <button
            type="button"
            className="absolute inset-y-0 right-0 pr-3 flex items-center"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4 text-gray-400" />
            ) : (
              <Eye className="h-4 w-4 text-gray-400" />
            )}
          </button>
        )}
      </div>
    );
  }
);

FormPasswordInput.displayName = 'FormPasswordInput';

// Form Textarea
export interface FormTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  error?: boolean;
  value?: string;
  onChange?: (value: string) => void;
  preventFocusLoss?: boolean;
  debugMode?: boolean;
}

export const FormTextarea = forwardRef<StableFocusTextareaRef, FormTextareaProps>(
  ({ className, error, value = '', onChange, preventFocusLoss = true, debugMode = false, onFocus, onBlur, ...props }, ref) => {
    const handleChange = (newValue: string) => {
      onChange?.(newValue);
    };

    const handleFocus = () => {
      if (onFocus && typeof onFocus === 'function') {
        // Create a synthetic event for compatibility
        const syntheticEvent = {
          target: { value },
          currentTarget: { value }
        } as React.FocusEvent<HTMLTextAreaElement>;
        onFocus(syntheticEvent);
      }
    };

    const handleBlur = () => {
      if (onBlur && typeof onBlur === 'function') {
        // Create a synthetic event for compatibility
        const syntheticEvent = {
          target: { value },
          currentTarget: { value }
        } as React.FocusEvent<HTMLTextAreaElement>;
        onBlur(syntheticEvent);
      }
    };

    // Remove conflicting props - they don't exist in the remaining props
    const stableProps = props;

    return (
      <StableFocusTextarea
        ref={ref}
        value={value}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        preventFocusLoss={preventFocusLoss}
        debugMode={debugMode}
        className={clsx(
          'block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm',
          error 
            ? 'border-red-300 text-red-900 placeholder-red-300 focus:ring-red-500 focus:border-red-500'
            : 'border-gray-300 text-gray-900',
          className
        )}
        {...stableProps}
      />
    );
  }
);

FormTextarea.displayName = 'FormTextarea';

// Form Select
export interface FormSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
  children: React.ReactNode;
}

export const FormSelect = forwardRef<HTMLSelectElement, FormSelectProps>(
  ({ className, error, children, ...props }, ref) => {
    return (
      <select
        ref={ref}
        className={clsx(
          'block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm',
          error 
            ? 'border-red-300 text-red-900 focus:ring-red-500 focus:border-red-500'
            : 'border-gray-300 text-gray-900',
          className
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);

FormSelect.displayName = 'FormSelect';

// Form Checkbox
export interface FormCheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: boolean;
}

export const FormCheckbox = forwardRef<HTMLInputElement, FormCheckboxProps>(
  ({ className, error, label, ...props }, ref) => {
    return (
      <div className="flex items-center">
        <input
          ref={ref}
          type="checkbox"
          className={clsx(
            'h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500',
            error && 'border-red-300',
            className
          )}
          {...props}
        />
        <label className="ml-2 block text-sm text-gray-900">
          {label}
        </label>
      </div>
    );
  }
);

FormCheckbox.displayName = 'FormCheckbox';

// Form Error Message
export interface FormErrorProps {
  message: string;
}

export const FormError: React.FC<FormErrorProps> = ({ message }) => {
  return (
    <div className="flex items-center space-x-1 text-sm text-red-600">
      <AlertCircle size={16} />
      <span>{message}</span>
    </div>
  );
};

// Form Help Text
export interface FormHelpProps {
  children: React.ReactNode;
}

export const FormHelp: React.FC<FormHelpProps> = ({ children }) => {
  return (
    <p className="text-sm text-gray-500">
      {children}
    </p>
  );
};