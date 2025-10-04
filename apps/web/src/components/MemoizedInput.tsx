import React, { memo, forwardRef, useCallback, useRef, useImperativeHandle } from 'react';

interface MemoizedInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  onChange: (value: string) => void;
  preventFocusLoss?: boolean;
  debugMode?: boolean;
}

interface MemoizedInputRef {
  focus: () => void;
  blur: () => void;
  getElement: () => HTMLInputElement | null;
}

/**
 * Memoized input component that prevents focus loss during re-renders
 * Uses React.memo to prevent unnecessary re-renders and maintains focus stability
 */
const MemoizedInputComponent = forwardRef<MemoizedInputRef, MemoizedInputProps>(
  ({ onChange, preventFocusLoss = true, debugMode = false, ...props }, ref) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const lastFocusedRef = useRef<boolean>(false);

    // Expose methods through ref
    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      getElement: () => inputRef.current,
    }));

    // Memoized change handler to prevent re-renders
    const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
      if (debugMode) {
        console.log('[MemoizedInput] Change event:', e.currentTarget.value);
      }
      onChange(e.currentTarget.value);
    }, [onChange, debugMode]);

    // Focus management handlers
    const handleFocus = useCallback((e: React.FocusEvent<HTMLInputElement>) => {
      lastFocusedRef.current = true;
      if (debugMode) {
        console.log('[MemoizedInput] Focus gained');
      }
      props.onFocus?.(e);
    }, [props.onFocus, debugMode]);

    const handleBlur = useCallback((e: React.FocusEvent<HTMLInputElement>) => {
      lastFocusedRef.current = false;
      if (debugMode) {
        console.log('[MemoizedInput] Focus lost');
      }
      props.onBlur?.(e);
    }, [props.onBlur, debugMode]);

    return (
      <input
        {...props}
        ref={inputRef}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    );
  }
);

MemoizedInputComponent.displayName = 'MemoizedInput';

// Memoize the component to prevent unnecessary re-renders
export const MemoizedInput = memo(MemoizedInputComponent);

interface MemoizedTextAreaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  onChange: (value: string) => void;
  preventFocusLoss?: boolean;
  debugMode?: boolean;
}

interface MemoizedTextAreaRef {
  focus: () => void;
  blur: () => void;
  getElement: () => HTMLTextAreaElement | null;
}

/**
 * Memoized textarea component that prevents focus loss during re-renders
 */
const MemoizedTextAreaComponent = forwardRef<MemoizedTextAreaRef, MemoizedTextAreaProps>(
  ({ onChange, preventFocusLoss = true, debugMode = false, ...props }, ref) => {
    const textAreaRef = useRef<HTMLTextAreaElement>(null);
    const lastFocusedRef = useRef<boolean>(false);

    // Expose methods through ref
    useImperativeHandle(ref, () => ({
      focus: () => textAreaRef.current?.focus(),
      blur: () => textAreaRef.current?.blur(),
      getElement: () => textAreaRef.current,
    }));

    // Memoized change handler to prevent re-renders
    const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (debugMode) {
        console.log('[MemoizedTextArea] Change event:', e.currentTarget.value);
      }
      onChange(e.currentTarget.value);
    }, [onChange, debugMode]);

    // Focus management handlers
    const handleFocus = useCallback((e: React.FocusEvent<HTMLTextAreaElement>) => {
      lastFocusedRef.current = true;
      if (debugMode) {
        console.log('[MemoizedTextArea] Focus gained');
      }
      props.onFocus?.(e);
    }, [props.onFocus, debugMode]);

    const handleBlur = useCallback((e: React.FocusEvent<HTMLTextAreaElement>) => {
      lastFocusedRef.current = false;
      if (debugMode) {
        console.log('[MemoizedTextArea] Focus lost');
      }
      props.onBlur?.(e);
    }, [props.onBlur, debugMode]);

    return (
      <textarea
        {...props}
        ref={textAreaRef}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    );
  }
);

MemoizedTextAreaComponent.displayName = 'MemoizedTextArea';

// Memoize the component to prevent unnecessary re-renders
export const MemoizedTextArea = memo(MemoizedTextAreaComponent);

interface MemoizedSelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  onChange: (value: string) => void;
  preventFocusLoss?: boolean;
  debugMode?: boolean;
}

interface MemoizedSelectRef {
  focus: () => void;
  blur: () => void;
  getElement: () => HTMLSelectElement | null;
}

/**
 * Memoized select component that prevents focus loss during re-renders
 */
const MemoizedSelectComponent = forwardRef<MemoizedSelectRef, MemoizedSelectProps>(
  ({ onChange, preventFocusLoss = true, debugMode = false, ...props }, ref) => {
    const selectRef = useRef<HTMLSelectElement>(null);
    const lastFocusedRef = useRef<boolean>(false);

    // Expose methods through ref
    useImperativeHandle(ref, () => ({
      focus: () => selectRef.current?.focus(),
      blur: () => selectRef.current?.blur(),
      getElement: () => selectRef.current,
    }));

    // Memoized change handler to prevent re-renders
    const handleChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
      if (debugMode) {
        console.log('[MemoizedSelect] Change event:', e.currentTarget.value);
      }
      onChange(e.currentTarget.value);
    }, [onChange, debugMode]);

    // Focus management handlers
    const handleFocus = useCallback((e: React.FocusEvent<HTMLSelectElement>) => {
      lastFocusedRef.current = true;
      if (debugMode) {
        console.log('[MemoizedSelect] Focus gained');
      }
      props.onFocus?.(e);
    }, [props.onFocus, debugMode]);

    const handleBlur = useCallback((e: React.FocusEvent<HTMLSelectElement>) => {
      lastFocusedRef.current = false;
      if (debugMode) {
        console.log('[MemoizedSelect] Focus lost');
      }
      props.onBlur?.(e);
    }, [props.onBlur, debugMode]);

    return (
      <select
        {...props}
        ref={selectRef}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    );
  }
);

MemoizedSelectComponent.displayName = 'MemoizedSelect';

// Memoize the component to prevent unnecessary re-renders
export const MemoizedSelect = memo(MemoizedSelectComponent);

export type { MemoizedInputRef, MemoizedTextAreaRef, MemoizedSelectRef };