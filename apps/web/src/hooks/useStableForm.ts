import { useState, useCallback, useMemo } from 'react';

/**
 * Hook for creating stable controlled form inputs
 * Ensures all form values are properly initialized and controlled
 */
export interface UseStableFormOptions<T> {
  initialValues: T;
  shouldUnregister?: boolean; // For React Hook Form compatibility
}

export interface StableFormHelpers<T> {
  values: T;
  setValue: <K extends keyof T>(key: K, value: T[K]) => void;
  setValues: (values: Partial<T>) => void;
  resetForm: () => void;
  getFieldProps: <K extends keyof T>(key: K) => {
    value: string;
    onChange: (value: string) => void;
  };
}

/**
 * Creates stable form state with proper controlled input patterns
 */
export function useStableForm<T extends Record<string, any>>(
  options: UseStableFormOptions<T>
): StableFormHelpers<T> {
  const { initialValues, shouldUnregister = false } = options;

  // Ensure all initial values are properly defined
  const stableInitialValues = useMemo(() => {
    const stable = {} as T;
    for (const key in initialValues) {
      const value = initialValues[key];
      // Ensure string values are never undefined/null
      if (typeof value === 'string' || value === null || value === undefined) {
        stable[key] = (value ?? '') as T[typeof key];
      } else {
        stable[key] = value;
      }
    }
    return stable;
  }, [initialValues]);

  const [values, setFormValues] = useState<T>(stableInitialValues);

  // Stable setValue function
  const setValue = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setFormValues(prev => ({
      ...prev,
      [key]: typeof value === 'string' ? (value ?? '') : value
    }));
  }, []);

  // Stable setValues function
  const setValues = useCallback((newValues: Partial<T>) => {
    setFormValues(prev => {
      const updated = { ...prev };
      for (const key in newValues) {
        const value = newValues[key];
        updated[key] = typeof value === 'string' ? (value ?? '') as T[typeof key] : value as T[typeof key];
      }
      return updated;
    });
  }, []);

  // Reset form to initial values
  const resetForm = useCallback(() => {
    setFormValues(stableInitialValues);
  }, [stableInitialValues]);

  // Get field props for controlled inputs
  const getFieldProps = useCallback(<K extends keyof T>(key: K) => {
    return {
      value: (values[key] ?? '') as string,
      onChange: (value: string) => setValue(key, value as T[K])
    };
  }, [values, setValue]);

  return {
    values,
    setValue,
    setValues,
    resetForm,
    getFieldProps
  };
}

/**
 * Hook for React Hook Form compatible stable patterns
 * Ensures shouldUnregister: false and stable defaultValues
 */
export interface UseStableReactHookFormOptions {
  shouldUnregister?: boolean;
  mode?: 'onChange' | 'onBlur' | 'onSubmit' | 'onTouched' | 'all';
}

export function getStableReactHookFormConfig(
  options: UseStableReactHookFormOptions = {}
): UseStableReactHookFormOptions {
  return {
    shouldUnregister: false, // Prevent uncontrolled/controlled flips
    mode: 'onChange', // Immediate validation for better UX
    ...options
  };
}

/**
 * Utility to ensure stable default values for React Hook Form
 */
export function getStableDefaultValues<T extends Record<string, any>>(
  values: T
): T {
  const stable = {} as T;
  for (const key in values) {
    const value = values[key];
    // Ensure string values are never undefined/null
    if (typeof value === 'string' || value === null || value === undefined) {
      stable[key] = (value ?? '') as T[typeof key];
    } else {
      stable[key] = value;
    }
  }
  return stable;
}