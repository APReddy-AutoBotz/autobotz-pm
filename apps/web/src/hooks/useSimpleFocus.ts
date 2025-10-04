/**
 * Simple Focus Hook - Non-intrusive focus handling
 * 
 * This replaces the problematic focus restoration hooks with simple,
 * non-intrusive alternatives that don't interfere with typing.
 */

import { useEffect, useRef } from 'react';

interface SimpleFocusOptions {
  enabled?: boolean;
  debugMode?: boolean;
  componentName?: string;
}

/**
 * Simple focus hook that doesn't interfere with typing
 */
export function useSimpleFocus(options: SimpleFocusOptions = {}) {
  const { debugMode = false, componentName = 'Component' } = options;

  useEffect(() => {
    if (debugMode) {
      console.log(`[SimpleFocus] ${componentName} initialized (non-intrusive)`);
    }
  }, [debugMode, componentName]);

  return {
    startRestoration: () => {},
    stopRestoration: () => {},
    getFocusState: () => null,
    triggerRestore: () => false,
    isEnabled: true
  };
}

/**
 * Simple input focus hook that doesn't interfere with typing
 */
export function useSimpleInputFocus(
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement>,
  options: SimpleFocusOptions = {}
) {
  const { debugMode = false } = options;

  useEffect(() => {
    const element = inputRef.current;
    if (!element || !debugMode) return;

    const handleFocus = () => {
      console.log('[SimpleInputFocus] Input focused (no interference)');
    };

    element.addEventListener('focus', handleFocus);
    return () => element.removeEventListener('focus', handleFocus);
  }, [inputRef, debugMode]);

  return {
    startRestoration: () => {},
    stopRestoration: () => {},
    triggerRestore: () => false
  };
}

/**
 * Simple form focus hook that doesn't interfere with typing
 */
export function useSimpleFormFocus(
  formRef: React.RefObject<HTMLFormElement>,
  options: SimpleFocusOptions = {}
) {
  const { debugMode = false } = options;

  useEffect(() => {
    if (debugMode) {
      console.log('[SimpleFormFocus] Form focus initialized (non-intrusive)');
    }
  }, [debugMode]);

  return {
    startRestoration: () => {},
    stopRestoration: () => {}
  };
}

/**
 * Simple input focus tracking that doesn't interfere
 */
export function useSimpleInputTracking(
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement>
) {
  // This hook does nothing to avoid interference
  return {};
}

// Export aliases for compatibility
export const useFocusRestoration = useSimpleFocus;
export const useInputFocusRestoration = useSimpleInputFocus;
export const useFormFocusRestoration = useSimpleFormFocus;
export const useInputFocusTracking = useSimpleInputTracking;

export default useSimpleFocus;