/**
 * Stable Focus Input Component
 * 
 * A wrapper component that maintains focus during re-renders and provides
 * automatic focus restoration for input fields.
 */

import React, { useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import { useInputFocusRestoration } from '../hooks/useFocusRestoration';

export interface StableFocusInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  preventFocusLoss?: boolean;
  debugMode?: boolean;
  restoreDelay?: number;
  maxRestoreAttempts?: number;
}

export interface StableFocusInputRef {
  focus: () => void;
  blur: () => void;
  select: () => void;
  setSelectionRange: (start: number, end: number) => void;
  getElement: () => HTMLInputElement | null;
}

/**
 * Input component that maintains focus during re-renders
 */
export const StableFocusInput = forwardRef<StableFocusInputRef, StableFocusInputProps>(({
  value,
  onChange,
  onFocus,
  onBlur,
  preventFocusLoss = true,
  debugMode = false,
  restoreDelay = 10,
  maxRestoreAttempts = 3,
  className = '',
  ...inputProps
}, ref) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const lastValueRef = useRef(value);
  const isFocusedRef = useRef(false);
  const cursorPositionRef = useRef<number>(0);

  // Enable focus restoration for this input
  useInputFocusRestoration(inputRef, {
    enabled: preventFocusLoss,
    debugMode,
    restoreDelay,
    maxRestoreAttempts,
    componentName: 'StableFocusInput'
  });

  // Expose methods through ref
  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    blur: () => inputRef.current?.blur(),
    select: () => inputRef.current?.select(),
    setSelectionRange: (start: number, end: number) => {
      inputRef.current?.setSelectionRange(start, end);
    },
    getElement: () => inputRef.current
  }), []);

  // Handle input changes with cursor position preservation
  const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = event.target.value;
    const cursorPos = event.target.selectionStart || 0;
    
    // Save cursor position
    cursorPositionRef.current = cursorPos;
    
    // Update value
    onChange(newValue);
    lastValueRef.current = newValue;
    
    if (debugMode) {
      console.log('[StableFocusInput] Value changed:', { newValue, cursorPos });
    }
  }, [onChange, debugMode]);

  // Handle focus events
  const handleFocus = useCallback(() => {
    isFocusedRef.current = true;
    
    if (debugMode) {
      console.log('[StableFocusInput] Focus gained');
    }
    
    onFocus?.();
  }, [onFocus, debugMode]);

  // Handle blur events
  const handleBlur = useCallback(() => {
    isFocusedRef.current = false;
    
    if (debugMode) {
      console.log('[StableFocusInput] Focus lost');
    }
    
    onBlur?.();
  }, [onBlur, debugMode]);

  // Preserve cursor position after re-renders
  useEffect(() => {
    const input = inputRef.current;
    if (!input || !isFocusedRef.current) return;

    // Only restore cursor position if the value actually changed
    if (lastValueRef.current !== value) {
      const cursorPos = Math.min(cursorPositionRef.current, value.length);
      
      // Use setTimeout to ensure DOM has updated
      setTimeout(() => {
        if (document.activeElement === input) {
          input.setSelectionRange(cursorPos, cursorPos);
          
          if (debugMode) {
            console.log('[StableFocusInput] Restored cursor position:', cursorPos);
          }
        }
      }, 0);
    }
    
    lastValueRef.current = value;
  }, [value, debugMode]);

  // Monitor for unexpected focus loss
  useEffect(() => {
    const input = inputRef.current;
    if (!input || !preventFocusLoss) return;

    let focusCheckInterval: NodeJS.Timeout;

    const startFocusMonitoring = () => {
      focusCheckInterval = setInterval(() => {
        if (isFocusedRef.current && document.activeElement !== input) {
          if (debugMode) {
            console.warn('[StableFocusInput] Unexpected focus loss detected, restoring');
          }
          
          // Restore focus
          input.focus();
          
          // Restore cursor position
          const cursorPos = Math.min(cursorPositionRef.current, input.value.length);
          input.setSelectionRange(cursorPos, cursorPos);
        }
      }, 50); // Check every 50ms
    };

    const stopFocusMonitoring = () => {
      if (focusCheckInterval) {
        clearInterval(focusCheckInterval);
      }
    };

    const handleInputFocus = () => {
      startFocusMonitoring();
    };

    const handleInputBlur = () => {
      stopFocusMonitoring();
    };

    input.addEventListener('focus', handleInputFocus);
    input.addEventListener('blur', handleInputBlur);

    return () => {
      input.removeEventListener('focus', handleInputFocus);
      input.removeEventListener('blur', handleInputBlur);
      stopFocusMonitoring();
    };
  }, [preventFocusLoss, debugMode]);

  // Enhanced keyboard event handling with navigation support
  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    cursorPositionRef.current = input.selectionStart || 0;
    
    // Handle special keyboard navigation
    switch (event.key) {
      case 'Tab':
        // Allow normal tab behavior for navigation
        if (debugMode) {
          console.log('[StableFocusInput] Tab navigation:', event.shiftKey ? 'backward' : 'forward');
        }
        break;
        
      case 'Enter':
        // Handle Enter key - can be used for form submission or navigation
        if (debugMode) {
          console.log('[StableFocusInput] Enter pressed');
        }
        // Allow default behavior unless specifically prevented
        break;
        
      case 'Escape':
        // Handle Escape key - typically used to cancel/blur
        if (debugMode) {
          console.log('[StableFocusInput] Escape pressed - blurring input');
        }
        input.blur();
        event.preventDefault();
        break;
        
      case 'ArrowUp':
      case 'ArrowDown':
        // For single-line inputs, these might be used for navigation
        if (debugMode) {
          console.log('[StableFocusInput] Arrow key pressed:', event.key);
        }
        break;
        
      default:
        // Regular typing - ensure focus is maintained
        if (debugMode) {
          console.log('[StableFocusInput] Key pressed:', event.key, 'Cursor:', cursorPositionRef.current);
        }
        break;
    }
    
    // Call original onKeyDown if provided
    inputProps.onKeyDown?.(event);
  }, [inputProps.onKeyDown, debugMode]);

  // Combine class names
  const combinedClassName = `${className} stable-focus-input`.trim();

  return (
    <input
      {...inputProps}
      ref={inputRef}
      value={value}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={combinedClassName}
      data-stable-focus="true"
    />
  );
});

StableFocusInput.displayName = 'StableFocusInput';

/**
 * Stable Focus Textarea Component
 */
export interface StableFocusTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  preventFocusLoss?: boolean;
  debugMode?: boolean;
  restoreDelay?: number;
  maxRestoreAttempts?: number;
}

export interface StableFocusTextareaRef {
  focus: () => void;
  blur: () => void;
  select: () => void;
  setSelectionRange: (start: number, end: number) => void;
  getElement: () => HTMLTextAreaElement | null;
}

export const StableFocusTextarea = forwardRef<StableFocusTextareaRef, StableFocusTextareaProps>(({
  value,
  onChange,
  onFocus,
  onBlur,
  preventFocusLoss = true,
  debugMode = false,
  restoreDelay = 10,
  maxRestoreAttempts = 3,
  className = '',
  ...textareaProps
}, ref) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastValueRef = useRef(value);
  const isFocusedRef = useRef(false);
  const cursorPositionRef = useRef<number>(0);

  // Enable focus restoration for this textarea
  useInputFocusRestoration(textareaRef, {
    enabled: preventFocusLoss,
    debugMode,
    restoreDelay,
    maxRestoreAttempts,
    componentName: 'StableFocusTextarea'
  });

  // Expose methods through ref
  useImperativeHandle(ref, () => ({
    focus: () => textareaRef.current?.focus(),
    blur: () => textareaRef.current?.blur(),
    select: () => textareaRef.current?.select(),
    setSelectionRange: (start: number, end: number) => {
      textareaRef.current?.setSelectionRange(start, end);
    },
    getElement: () => textareaRef.current
  }), []);

  // Handle textarea changes with cursor position preservation
  const handleChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = event.target.value;
    const cursorPos = event.target.selectionStart || 0;
    
    cursorPositionRef.current = cursorPos;
    onChange(newValue);
    lastValueRef.current = newValue;
    
    if (debugMode) {
      console.log('[StableFocusTextarea] Value changed:', { newValue, cursorPos });
    }
  }, [onChange, debugMode]);

  // Handle focus events
  const handleFocus = useCallback(() => {
    isFocusedRef.current = true;
    
    if (debugMode) {
      console.log('[StableFocusTextarea] Focus gained');
    }
    
    onFocus?.();
  }, [onFocus, debugMode]);

  // Handle blur events
  const handleBlur = useCallback(() => {
    isFocusedRef.current = false;
    
    if (debugMode) {
      console.log('[StableFocusTextarea] Focus lost');
    }
    
    onBlur?.();
  }, [onBlur, debugMode]);

  // Preserve cursor position after re-renders
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea || !isFocusedRef.current) return;

    if (lastValueRef.current !== value) {
      const cursorPos = Math.min(cursorPositionRef.current, value.length);
      
      setTimeout(() => {
        if (document.activeElement === textarea) {
          textarea.setSelectionRange(cursorPos, cursorPos);
          
          if (debugMode) {
            console.log('[StableFocusTextarea] Restored cursor position:', cursorPos);
          }
        }
      }, 0);
    }
    
    lastValueRef.current = value;
  }, [value, debugMode]);

  // Enhanced keyboard event handling with navigation support
  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = event.currentTarget;
    cursorPositionRef.current = textarea.selectionStart || 0;
    
    // Handle special keyboard navigation
    switch (event.key) {
      case 'Tab':
        // For textareas, Tab might insert a tab character or navigate
        // Allow default behavior unless Ctrl+Tab (which should navigate)
        if (event.ctrlKey) {
          if (debugMode) {
            console.log('[StableFocusTextarea] Ctrl+Tab navigation');
          }
          // Allow navigation
        } else {
          if (debugMode) {
            console.log('[StableFocusTextarea] Tab character insertion');
          }
          // Allow tab character insertion in textarea
        }
        break;
        
      case 'Enter':
        // In textarea, Enter creates new line - allow default behavior
        if (debugMode) {
          console.log('[StableFocusTextarea] Enter pressed - new line');
        }
        break;
        
      case 'Escape':
        // Handle Escape key - blur the textarea
        if (debugMode) {
          console.log('[StableFocusTextarea] Escape pressed - blurring textarea');
        }
        textarea.blur();
        event.preventDefault();
        break;
        
      default:
        if (debugMode) {
          console.log('[StableFocusTextarea] Key pressed:', event.key, 'Cursor:', cursorPositionRef.current);
        }
        break;
    }
    
    // Call original onKeyDown if provided
    textareaProps.onKeyDown?.(event);
  }, [textareaProps.onKeyDown, debugMode]);

  const combinedClassName = `${className} stable-focus-textarea`.trim();

  return (
    <textarea
      {...textareaProps}
      ref={textareaRef}
      value={value}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={combinedClassName}
      data-stable-focus="true"
    />
  );
});

StableFocusTextarea.displayName = 'StableFocusTextarea';

export default StableFocusInput;