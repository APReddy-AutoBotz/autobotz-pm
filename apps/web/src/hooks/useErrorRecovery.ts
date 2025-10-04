import { useState, useCallback, useRef, useEffect } from 'react';
import { getPreservedRequestData, clearPreservedRequestData } from '../lib/enhanced-http';

export interface ErrorRecoveryState {
  error: Error | null;
  isRecovering: boolean;
  recoveryAttempts: number;
  canRecover: boolean;
  preservedData: any;
  lastErrorTime: number | null;
}

export interface ErrorRecoveryOptions {
  maxRetries?: number;
  retryDelay?: number;
  autoRecover?: boolean;
  preserveData?: boolean;
  onError?: (error: Error) => void;
  onRecover?: () => void;
}

export function useErrorRecovery(options: ErrorRecoveryOptions = {}) {
  const {
    maxRetries = 3,
    retryDelay = 1000,
    autoRecover = false,
    preserveData = true,
    onError,
    onRecover
  } = options;

  const [state, setState] = useState<ErrorRecoveryState>({
    error: null,
    isRecovering: false,
    recoveryAttempts: 0,
    canRecover: true,
    preservedData: null,
    lastErrorTime: null
  });

  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

  const handleError = useCallback((error: Error) => {
    if (!mountedRef.current) return;

    // Preserve data if requested
    let preserved = null;
    if (preserveData) {
      preserved = getPreservedRequestData();
    }

    setState(prevState => ({
      ...prevState,
      error,
      lastErrorTime: Date.now(),
      preservedData: preserved,
      canRecover: prevState.recoveryAttempts < maxRetries
    }));

    // Call error callback
    if (onError) {
      onError(error);
    }

    // Auto-recover if enabled and possible
    if (autoRecover && state.recoveryAttempts < maxRetries) {
      scheduleRecovery();
    }
  }, [maxRetries, preserveData, onError, autoRecover, state.recoveryAttempts]);

  const scheduleRecovery = useCallback(() => {
    if (!mountedRef.current || state.isRecovering) return;

    setState(prevState => ({
      ...prevState,
      isRecovering: true
    }));

    retryTimeoutRef.current = setTimeout(() => {
      if (!mountedRef.current) return;

      setState(prevState => ({
        ...prevState,
        isRecovering: false,
        recoveryAttempts: prevState.recoveryAttempts + 1
      }));

      recover();
    }, retryDelay * Math.pow(2, state.recoveryAttempts)); // Exponential backoff
  }, [retryDelay, state.recoveryAttempts, state.isRecovering]);

  const recover = useCallback(() => {
    if (!mountedRef.current) return;

    setState(prevState => ({
      ...prevState,
      error: null,
      isRecovering: false,
      lastErrorTime: null
    }));

    // Call recovery callback
    if (onRecover) {
      onRecover();
    }
  }, [onRecover]);

  const manualRecover = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    recover();
  }, [recover]);

  const reset = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }

    setState({
      error: null,
      isRecovering: false,
      recoveryAttempts: 0,
      canRecover: true,
      preservedData: null,
      lastErrorTime: null
    });

    clearPreservedRequestData();
  }, []);

  const restoreData = useCallback(() => {
    const preserved = getPreservedRequestData();
    if (preserved) {
      setState(prevState => ({
        ...prevState,
        preservedData: preserved
      }));
      return preserved;
    }
    return null;
  }, []);

  const clearData = useCallback(() => {
    clearPreservedRequestData();
    setState(prevState => ({
      ...prevState,
      preservedData: null
    }));
  }, []);

  return {
    ...state,
    handleError,
    recover: manualRecover,
    reset,
    restoreData,
    clearData,
    scheduleRecovery
  };
}

// Hook for handling async operations with error recovery
export function useAsyncWithRecovery<T>(
  asyncFn: () => Promise<T>,
  options: ErrorRecoveryOptions & {
    onSuccess?: (result: T) => void;
  } = {}
) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<T | null>(null);
  const errorRecovery = useErrorRecovery(options);

  const execute = useCallback(async () => {
    if (loading) return;

    setLoading(true);
    try {
      const res = await asyncFn();
      setResult(res);
      if (options.onSuccess) {
        options.onSuccess(res);
      }
      // Reset error state on success
      errorRecovery.reset();
    } catch (error) {
      errorRecovery.handleError(error as Error);
    } finally {
      setLoading(false);
    }
  }, [asyncFn, loading, options, errorRecovery]);

  const retry = useCallback(() => {
    errorRecovery.recover();
    execute();
  }, [errorRecovery, execute]);

  return {
    loading,
    result,
    execute,
    retry,
    ...errorRecovery
  };
}

// Hook for form submission with error recovery
export function useFormWithRecovery<T>(
  submitFn: (data: T) => Promise<any>,
  options: ErrorRecoveryOptions = {}
) {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const errorRecovery = useErrorRecovery({
    ...options,
    preserveData: true // Always preserve form data
  });

  const submit = useCallback(async (data: T) => {
    if (submitting) return;

    setSubmitting(true);
    try {
      // Preserve form data before submission
      if (typeof data === 'object' && data !== null) {
        sessionStorage.setItem('preserved_form_data', JSON.stringify({
          data,
          timestamp: Date.now()
        }));
      }

      const result = await submitFn(data);
      setSubmitted(true);
      
      // Clear preserved data on success
      sessionStorage.removeItem('preserved_form_data');
      errorRecovery.reset();
      
      return result;
    } catch (error) {
      errorRecovery.handleError(error as Error);
      throw error;
    } finally {
      setSubmitting(false);
    }
  }, [submitFn, submitting, errorRecovery]);

  const getPreservedFormData = useCallback((): T | null => {
    try {
      const preserved = sessionStorage.getItem('preserved_form_data');
      if (preserved) {
        const { data, timestamp } = JSON.parse(preserved);
        // Only return data that's less than 30 minutes old
        if (Date.now() - timestamp < 1800000) {
          return data;
        }
        sessionStorage.removeItem('preserved_form_data');
      }
    } catch (e) {
      // Ignore storage errors
    }
    return null;
  }, []);

  const clearPreservedFormData = useCallback(() => {
    try {
      sessionStorage.removeItem('preserved_form_data');
    } catch (e) {
      // Ignore storage errors
    }
  }, []);

  const retry = useCallback((data: T) => {
    errorRecovery.recover();
    return submit(data);
  }, [errorRecovery, submit]);

  return {
    submitting,
    submitted,
    submit,
    retry,
    getPreservedFormData,
    clearPreservedFormData,
    ...errorRecovery
  };
}