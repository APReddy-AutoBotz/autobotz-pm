/**
 * React Hook for Focus Restoration
 * 
 * This hook provides easy integration with the focus restoration utility
 * for React components, especially forms and input fields.
 */

import { isTypingContext } from '../lib/dom/isTypingContext';
import React, { useEffect, useRef, useCallback } from 'react';
import { focusRestorationManager, FocusRestorationOptions, FocusState } from '../utils/focusRestoration';

interface UseFocusRestorationOptions extends FocusRestorationOptions {
  autoStart?: boolean;
  trackComponent?: boolean;
  componentName?: string;
}

interface UseFocusRestorationReturn {
  startRestoration: () => void;
  stopRestoration: () => void;
  getFocusState: () => FocusState | null;
  triggerRestore: () => boolean;
  isEnabled: boolean;
}

/**
 * Hook to enable focus restoration for a component
 */
export function useFocusRestoration(options: UseFocusRestorationOptions = {}): UseFocusRestorationReturn {
  const {
    autoStart = true,
    trackComponent = true,
    componentName = 'UnknownComponent',
    ...restorationOptions
  } = options;

  const isInitializedRef = useRef(false);

  // Configure the focus restoration manager
  useEffect(() => {
    if (Object.keys(restorationOptions).length > 0) {
      focusRestorationManager.configure(restorationOptions);
    }
  }, [restorationOptions]);

  // Auto-start restoration if enabled
  useEffect(() => {
    if (autoStart && !isInitializedRef.current) {
      focusRestorationManager.start();
      isInitializedRef.current = true;
      
      if (restorationOptions.debugMode) {
        console.log(`[FocusRestoration] Auto-started for component: ${componentName}`);
      }
    }

    // Cleanup on unmount
    return () => {
      if (autoStart && isInitializedRef.current) {
        // Only stop if this was the component that started it
        // In a real app, you might want more sophisticated lifecycle management
        if (restorationOptions.debugMode) {
          console.log(`[FocusRestoration] Cleaning up for component: ${componentName}`);
        }
      }
    };
  }, [autoStart, componentName, restorationOptions.debugMode]);

  const startRestoration = useCallback(() => {
    focusRestorationManager.start();
  }, []);

  const stopRestoration = useCallback(() => {
    focusRestorationManager.stop();
  }, []);

  const getFocusState = useCallback(() => {
    return focusRestorationManager.getFocusState();
  }, []);

  const triggerRestore = useCallback(() => {
    return focusRestorationManager.triggerRestore();
  }, []);

  return {
    startRestoration,
    stopRestoration,
    getFocusState,
    triggerRestore,
    isEnabled: restorationOptions.enabled ?? true
  };
}

/**
 * Hook specifically for input field focus restoration
 */
export function useInputFocusRestoration(
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement>,
  options: UseFocusRestorationOptions = {}
) {
  const { startRestoration, stopRestoration, triggerRestore } = useFocusRestoration({
    ...options,
    componentName: options.componentName || 'InputField'
  });

  // Enhanced input-specific focus handling
  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;

    let lastValue = element.value;
    let focusLossCount = 0;
    const maxFocusLoss = 3;

    const handleFocus = () => {
      focusLossCount = 0; // Reset on successful focus
      if (options.debugMode) {
        console.log('[InputFocusRestoration] Input focused:', element.id || element.name);
      }
    };

    const handleBlur = (event: FocusEvent) => {
      // Only trigger restoration if blur was unexpected
      // (not caused by user clicking elsewhere)
      if (!event.relatedTarget) {
        setTimeout(() => {
          if (document.activeElement === document.body || document.activeElement === null) {
            focusLossCount++;
            if (focusLossCount <= maxFocusLoss) {
              if (options.debugMode) {
                console.warn('[InputFocusRestoration] Unexpected blur, attempting restore');
              }
              element.focus();
            }
          }
        }, 10);
      }
    };

    const handleInput = () => {
    if (isTypingContext(event.target)) return;
      const currentValue = element.value;
      
      // Check if typing caused focus loss
      if (currentValue !== lastValue) {
        setTimeout(() => {
          if (document.activeElement !== element) {
            focusLossCount++;
            if (focusLossCount <= maxFocusLoss) {
              if (options.debugMode) {
                console.warn('[InputFocusRestoration] Focus lost during typing, restoring');
              }
              
              // Restore focus and cursor position
              element.focus();
              
              // Try to maintain cursor position
              const cursorPos = currentValue.length;
              element.setSelectionRange(cursorPos, cursorPos);
            }
          }
        }, 5);
      }
      
      lastValue = currentValue;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
    if (isTypingContext(event.target)) return;
      // Save cursor position before potential focus loss
      const cursorPos = element.selectionStart || 0;
      
      // Check for focus loss after keydown
      setTimeout(() => {
        if (document.activeElement !== element) {
          focusLossCount++;
          if (focusLossCount <= maxFocusLoss) {
            if (options.debugMode) {
              console.warn('[InputFocusRestoration] Focus lost after keydown, restoring');
            }
            
            element.focus();
            element.setSelectionRange(cursorPos + 1, cursorPos + 1);
          }
        }
      }, 5);
    };

    element.addEventListener('focus', handleFocus);
    element.addEventListener('blur', handleBlur);
    element.addEventListener('input', handleInput);
    element.addEventListener('keydown', handleKeyDown);

    return () => {
      element.removeEventListener('focus', handleFocus);
      element.removeEventListener('blur', handleBlur);
      element.removeEventListener('input', handleInput);
      element.removeEventListener('keydown', handleKeyDown);
    };
  }, [inputRef, options.debugMode, triggerRestore]);

  return {
    startRestoration,
    stopRestoration,
    triggerRestore
  };
}

/**
 * Hook for form-level focus restoration
 */
export function useFormFocusRestoration(
  formRef: React.RefObject<HTMLFormElement>,
  options: UseFocusRestorationOptions = {}
) {
  const { startRestoration, stopRestoration } = useFocusRestoration({
    ...options,
    componentName: options.componentName || 'Form'
  });

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;

    // Track all focusable elements in the form
    const focusableElements = form.querySelectorAll(
      'input, textarea, select, button, [tabindex]:not([tabindex="-1"])'
    );

    let lastFocusedElement: Element | null = null;

    const handleFormFocusIn = (event: Event) => {
      lastFocusedElement = event.target as Element;
    };

    const handleFormFocusOut = (event: Event) => {
      const target = event.target as Element;
      
      // Check if focus moved outside the form unexpectedly
      setTimeout(() => {
        const activeElement = document.activeElement;
        const isInForm = form.contains(activeElement);
        
        if (!isInForm && lastFocusedElement && form.contains(lastFocusedElement)) {
          if (options.debugMode) {
            console.warn('[FormFocusRestoration] Focus left form unexpectedly');
          }
          
          // Try to restore focus to the last focused element in the form
          if (lastFocusedElement instanceof HTMLElement) {
            lastFocusedElement.focus();
          }
        }
      }, 10);
    };

    form.addEventListener('focusin', handleFormFocusIn);
    form.addEventListener('focusout', handleFormFocusOut);

    return () => {
      form.removeEventListener('focusin', handleFormFocusIn);
      form.removeEventListener('focusout', handleFormFocusOut);
    };
  }, [formRef, options.debugMode]);

  return {
    startRestoration,
    stopRestoration
  };
}

/**
 * Higher-order component to add focus restoration to any component
 */
export function withFocusRestoration<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  options: UseFocusRestorationOptions = {}
): React.ComponentType<P> {
  const WithFocusRestorationComponent: React.FC<P> = (props: P) => {
    useFocusRestoration({
      ...options,
      componentName: options.componentName || WrappedComponent.displayName || WrappedComponent.name
    });

    return React.createElement(WrappedComponent, props);
  };

  WithFocusRestorationComponent.displayName = 
    `withFocusRestoration(${options.componentName || WrappedComponent.displayName || WrappedComponent.name})`;

  return WithFocusRestorationComponent;
}

export default useFocusRestoration;