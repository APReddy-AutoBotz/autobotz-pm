import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

export interface AccessibilityPreferences {
  highContrast: boolean;
  reducedMotion: boolean;
  fontSize: 'small' | 'medium' | 'large' | 'extra-large';
  screenReaderOptimizations: boolean;
  keyboardNavigation: boolean;
}

export interface AccessibilityState {
  preferences: AccessibilityPreferences;
  isScreenReaderActive: boolean;
  isKeyboardUser: boolean;
  announcements: string[];
}

const DEFAULT_PREFERENCES: AccessibilityPreferences = {
  highContrast: false,
  reducedMotion: false,
  fontSize: 'medium',
  screenReaderOptimizations: false,
  keyboardNavigation: true
};

export const useAccessibility = () => {
  const { t } = useTranslation();
  const [state, setState] = useState<AccessibilityState>({
    preferences: DEFAULT_PREFERENCES,
    isScreenReaderActive: false,
    isKeyboardUser: false,
    announcements: []
  });

  // Load preferences from localStorage
  useEffect(() => {
    const savedPreferences = localStorage.getItem('accessibility-preferences');
    if (savedPreferences) {
      try {
        const parsed = JSON.parse(savedPreferences);
        setState(prev => ({
          ...prev,
          preferences: { ...DEFAULT_PREFERENCES, ...parsed }
        }));
      } catch (error) {
        console.warn('Failed to parse accessibility preferences:', error);
      }
    }
  }, []);

  // Detect system preferences
  useEffect(() => {
    const mediaQueries = {
      highContrast: window.matchMedia('(prefers-contrast: high)'),
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)')
    };

    const updateSystemPreferences = () => {
      setState(prev => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          highContrast: prev.preferences.highContrast || mediaQueries.highContrast.matches,
          reducedMotion: prev.preferences.reducedMotion || mediaQueries.reducedMotion.matches
        }
      }));
    };

    // Initial check
    updateSystemPreferences();

    // Listen for changes
    Object.values(mediaQueries).forEach(mq => {
      mq.addEventListener('change', updateSystemPreferences);
    });

    return () => {
      Object.values(mediaQueries).forEach(mq => {
        mq.removeEventListener('change', updateSystemPreferences);
      });
    };
  }, []);

  // Detect screen reader usage
  useEffect(() => {
    const detectScreenReader = () => {
      // Check for common screen reader indicators
      const hasScreenReader = !!(
        window.navigator.userAgent.match(/NVDA|JAWS|VoiceOver|TalkBack|Dragon/i) ||
        window.speechSynthesis ||
        document.querySelector('[aria-live]')
      );

      setState(prev => ({
        ...prev,
        isScreenReaderActive: hasScreenReader,
        preferences: {
          ...prev.preferences,
          screenReaderOptimizations: hasScreenReader || prev.preferences.screenReaderOptimizations
        }
      }));
    };

    detectScreenReader();
  }, []);

  // Detect keyboard navigation
  useEffect(() => {
    let isUsingKeyboard = false;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ' || e.key.startsWith('Arrow')) {
        isUsingKeyboard = true;
        setState(prev => ({ ...prev, isKeyboardUser: true }));
      }
    };

    const handleMouseDown = () => {
      if (isUsingKeyboard) {
        isUsingKeyboard = false;
        setState(prev => ({ ...prev, isKeyboardUser: false }));
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);

  // Apply accessibility preferences to DOM
  useEffect(() => {
    const { preferences } = state;
    const root = document.documentElement;

    // High contrast
    if (preferences.highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }

    // Reduced motion
    if (preferences.reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }

    // Font size
    root.classList.remove('font-small', 'font-medium', 'font-large', 'font-extra-large');
    root.classList.add(`font-${preferences.fontSize}`);

    // Screen reader optimizations
    if (preferences.screenReaderOptimizations) {
      root.classList.add('screen-reader-optimized');
    } else {
      root.classList.remove('screen-reader-optimized');
    }

    // Keyboard navigation
    if (preferences.keyboardNavigation) {
      root.classList.add('keyboard-navigation');
    } else {
      root.classList.remove('keyboard-navigation');
    }
  }, [state.preferences]);

  // Save preferences to localStorage
  useEffect(() => {
    localStorage.setItem('accessibility-preferences', JSON.stringify(state.preferences));
  }, [state.preferences]);

  const updatePreferences = useCallback((updates: Partial<AccessibilityPreferences>) => {
    setState(prev => ({
      ...prev,
      preferences: { ...prev.preferences, ...updates }
    }));
  }, []);

  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    setState(prev => ({
      ...prev,
      announcements: [...prev.announcements, message]
    }));

    // Create live region for screen readers
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', priority);
    liveRegion.setAttribute('aria-atomic', 'true');
    liveRegion.className = 'sr-only';
    liveRegion.textContent = message;
    
    document.body.appendChild(liveRegion);
    
    // Remove after announcement
    setTimeout(() => {
      document.body.removeChild(liveRegion);
      setState(prev => ({
        ...prev,
        announcements: prev.announcements.filter(a => a !== message)
      }));
    }, 1000);
  }, []);

  const clearAnnouncements = useCallback(() => {
    setState(prev => ({ ...prev, announcements: [] }));
  }, []);

  // Focus management utilities
  const focusFirstElement = useCallback((container?: HTMLElement) => {
    const focusableElements = (container || document).querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0] as HTMLElement;
    if (firstElement) {
      firstElement.focus();
    }
  }, []);

  const focusLastElement = useCallback((container?: HTMLElement) => {
    const focusableElements = (container || document).querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;
    if (lastElement) {
      lastElement.focus();
    }
  }, []);

  const trapFocus = useCallback((container: HTMLElement) => {
    const focusableElements = container.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    container.addEventListener('keydown', handleKeyDown);
    return () => container.removeEventListener('keydown', handleKeyDown);
  }, []);

  return {
    ...state,
    updatePreferences,
    announce,
    clearAnnouncements,
    focusFirstElement,
    focusLastElement,
    trapFocus,
    // Utility functions
    getAriaLabel: (key: string, values?: Record<string, any>) => t(`accessibility.${key}`, values),
    isHighContrast: state.preferences.highContrast,
    isReducedMotion: state.preferences.reducedMotion,
    fontSize: state.preferences.fontSize,
    isScreenReaderOptimized: state.preferences.screenReaderOptimizations
  };
};