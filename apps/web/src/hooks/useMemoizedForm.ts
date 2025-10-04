import { useCallback, useState } from 'react';

/**
 * Custom hook for memoized form handling to prevent unnecessary re-renders
 * @param initialState - Initial form state
 * @returns Object with form state, memoized handlers, and utilities
 */
export function useMemoizedForm<T extends Record<string, any>>(initialState: T) {
  const [formState, setFormState] = useState<T>(initialState);

  // Memoized handler for updating individual form fields
  const updateField = useCallback((field: keyof T) => (value: any) => {
    setFormState(prev => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  // Memoized handler for updating multiple fields at once
  const updateFields = useCallback((updates: Partial<T>) => {
    setFormState(prev => ({
      ...prev,
      ...updates,
    }));
  }, []);

  // Memoized handler for resetting the form
  const resetForm = useCallback(() => {
    setFormState(initialState);
  }, [initialState]);

  // Memoized handler for setting entire form state
  const setForm = useCallback((newState: T) => {
    setFormState(newState);
  }, []);

  // Memoized change handler for input elements
  const createChangeHandler = useCallback((field: keyof T) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const value = e.target.type === 'checkbox' 
      ? (e.target as HTMLInputElement).checked 
      : e.target.value;
    
    setFormState(prev => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  return {
    formState,
    updateField,
    updateFields,
    resetForm,
    setForm,
    createChangeHandler,
  };
}

/**
 * Hook for memoized simple state management to prevent re-renders
 * @param initialValue - Initial state value
 * @returns Array with state value and memoized setter
 */
export function useMemoizedState<T>(initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(initialValue);

  const memoizedSetState = useCallback((value: T | ((prev: T) => T)) => {
    setState(value);
  }, []);

  return [state, memoizedSetState];
}

/**
 * Hook for creating memoized event handlers
 * @param handler - The event handler function
 * @param deps - Dependencies array for useCallback
 * @returns Memoized event handler
 */
export function useMemoizedCallback<T extends (...args: any[]) => any>(
  handler: T,
  deps: React.DependencyList
): T {
  return useCallback(handler, deps);
}