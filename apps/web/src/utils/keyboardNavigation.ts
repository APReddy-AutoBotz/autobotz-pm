/**
 * Keyboard navigation utilities for accessibility
 */

export interface KeyboardNavigationOptions {
  wrap?: boolean;
  skipDisabled?: boolean;
  orientation?: 'horizontal' | 'vertical' | 'both';
}

export interface FocusableElement extends HTMLElement {
  disabled?: boolean;
  tabIndex?: number;
}

/**
 * Get all focusable elements within a container
 */
export const getFocusableElements = (container: HTMLElement): FocusableElement[] => {
  const focusableSelectors = [
    'button:not([disabled])',
    '[href]',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
    '[contenteditable="true"]',
    '[role="button"]:not([aria-disabled="true"])',
    '[role="link"]:not([aria-disabled="true"])',
    '[role="menuitem"]:not([aria-disabled="true"])',
    '[role="tab"]:not([aria-disabled="true"])',
    '[role="option"]:not([aria-disabled="true"])'
  ].join(', ');

  return Array.from(container.querySelectorAll(focusableSelectors)) as FocusableElement[];
};

/**
 * Get the currently focused element index within a list of elements
 */
export const getCurrentFocusIndex = (elements: FocusableElement[]): number => {
  const activeElement = document.activeElement as FocusableElement;
  return elements.findIndex(el => el === activeElement);
};

/**
 * Focus the next element in a list
 */
export const focusNext = (
  elements: FocusableElement[],
  currentIndex: number,
  options: KeyboardNavigationOptions = {}
): number => {
  const { wrap = true, skipDisabled = true } = options;
  
  if (elements.length === 0) return -1;
  
  let nextIndex = currentIndex + 1;
  
  // Handle wrapping
  if (nextIndex >= elements.length) {
    nextIndex = wrap ? 0 : elements.length - 1;
  }
  
  // Skip disabled elements
  if (skipDisabled) {
    let attempts = 0;
    while (attempts < elements.length && elements[nextIndex]?.disabled) {
      nextIndex = (nextIndex + 1) % elements.length;
      attempts++;
    }
    
    if (attempts >= elements.length) return currentIndex; // All elements are disabled
  }
  
  elements[nextIndex]?.focus();
  return nextIndex;
};

/**
 * Focus the previous element in a list
 */
export const focusPrevious = (
  elements: FocusableElement[],
  currentIndex: number,
  options: KeyboardNavigationOptions = {}
): number => {
  const { wrap = true, skipDisabled = true } = options;
  
  if (elements.length === 0) return -1;
  
  let prevIndex = currentIndex - 1;
  
  // Handle wrapping
  if (prevIndex < 0) {
    prevIndex = wrap ? elements.length - 1 : 0;
  }
  
  // Skip disabled elements
  if (skipDisabled) {
    let attempts = 0;
    while (attempts < elements.length && elements[prevIndex]?.disabled) {
      prevIndex = prevIndex - 1 < 0 ? elements.length - 1 : prevIndex - 1;
      attempts++;
    }
    
    if (attempts >= elements.length) return currentIndex; // All elements are disabled
  }
  
  elements[prevIndex]?.focus();
  return prevIndex;
};

/**
 * Focus the first element in a list
 */
export const focusFirst = (elements: FocusableElement[], skipDisabled = true): number => {
  if (elements.length === 0) return -1;
  
  let firstIndex = 0;
  
  if (skipDisabled) {
    while (firstIndex < elements.length && elements[firstIndex]?.disabled) {
      firstIndex++;
    }
    
    if (firstIndex >= elements.length) return -1; // All elements are disabled
  }
  
  elements[firstIndex]?.focus();
  return firstIndex;
};

/**
 * Focus the last element in a list
 */
export const focusLast = (elements: FocusableElement[], skipDisabled = true): number => {
  if (elements.length === 0) return -1;
  
  let lastIndex = elements.length - 1;
  
  if (skipDisabled) {
    while (lastIndex >= 0 && elements[lastIndex]?.disabled) {
      lastIndex--;
    }
    
    if (lastIndex < 0) return -1; // All elements are disabled
  }
  
  elements[lastIndex]?.focus();
  return lastIndex;
};

/**
 * Handle arrow key navigation
 */
export const handleArrowNavigation = (
  event: KeyboardEvent,
  container: HTMLElement,
  options: KeyboardNavigationOptions = {}
): boolean => {
  const { orientation = 'both' } = options;
  const elements = getFocusableElements(container);
  const currentIndex = getCurrentFocusIndex(elements);
  
  if (currentIndex === -1) return false;
  
  let handled = false;
  
  switch (event.key) {
    case 'ArrowDown':
      if (orientation === 'vertical' || orientation === 'both') {
        event.preventDefault();
        focusNext(elements, currentIndex, options);
        handled = true;
      }
      break;
      
    case 'ArrowUp':
      if (orientation === 'vertical' || orientation === 'both') {
        event.preventDefault();
        focusPrevious(elements, currentIndex, options);
        handled = true;
      }
      break;
      
    case 'ArrowRight':
      if (orientation === 'horizontal' || orientation === 'both') {
        event.preventDefault();
        focusNext(elements, currentIndex, options);
        handled = true;
      }
      break;
      
    case 'ArrowLeft':
      if (orientation === 'horizontal' || orientation === 'both') {
        event.preventDefault();
        focusPrevious(elements, currentIndex, options);
        handled = true;
      }
      break;
      
    case 'Home':
      event.preventDefault();
      focusFirst(elements, options.skipDisabled);
      handled = true;
      break;
      
    case 'End':
      event.preventDefault();
      focusLast(elements, options.skipDisabled);
      handled = true;
      break;
  }
  
  return handled;
};

/**
 * Create a roving tabindex manager for a container
 */
export const createRovingTabindex = (container: HTMLElement) => {
  const elements = getFocusableElements(container);
  
  // Set initial tabindex values
  elements.forEach((element, index) => {
    element.tabIndex = index === 0 ? 0 : -1;
  });
  
  const updateTabindex = (activeIndex: number) => {
    elements.forEach((element, index) => {
      element.tabIndex = index === activeIndex ? 0 : -1;
    });
  };
  
  const handleKeyDown = (event: KeyboardEvent) => {
    const currentIndex = getCurrentFocusIndex(elements);
    if (currentIndex === -1) return;
    
    let newIndex = currentIndex;
    
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        event.preventDefault();
        newIndex = focusNext(elements, currentIndex);
        break;
        
      case 'ArrowUp':
      case 'ArrowLeft':
        event.preventDefault();
        newIndex = focusPrevious(elements, currentIndex);
        break;
        
      case 'Home':
        event.preventDefault();
        newIndex = focusFirst(elements);
        break;
        
      case 'End':
        event.preventDefault();
        newIndex = focusLast(elements);
        break;
    }
    
    if (newIndex !== currentIndex && newIndex !== -1) {
      updateTabindex(newIndex);
    }
  };
  
  const handleFocus = (event: FocusEvent) => {
    const target = event.target as FocusableElement;
    const index = elements.indexOf(target);
    if (index !== -1) {
      updateTabindex(index);
    }
  };
  
  container.addEventListener('keydown', handleKeyDown);
  container.addEventListener('focus', handleFocus, true);
  
  return {
    destroy: () => {
      container.removeEventListener('keydown', handleKeyDown);
      container.removeEventListener('focus', handleFocus, true);
    },
    updateElements: () => {
      const newElements = getFocusableElements(container);
      elements.splice(0, elements.length, ...newElements);
      updateTabindex(0);
    }
  };
};

/**
 * Escape key handler for closing modals/dropdowns
 */
export const handleEscapeKey = (
  event: KeyboardEvent,
  callback: () => void,
  condition: () => boolean = () => true
): boolean => {
  if (event.key === 'Escape' && condition()) {
    event.preventDefault();
    event.stopPropagation();
    callback();
    return true;
  }
  return false;
};

/**
 * Enter/Space key handler for activating elements
 */
export const handleActivationKeys = (
  event: KeyboardEvent,
  callback: () => void,
  element?: HTMLElement
): boolean => {
  if (event.key === 'Enter' || event.key === ' ') {
    // Don't handle space on input elements (except buttons)
    if (element && element.tagName === 'INPUT' && element.getAttribute('type') !== 'button') {
      return false;
    }
    
    event.preventDefault();
    callback();
    return true;
  }
  return false;
};

/**
 * Check if an element is visible and focusable
 */
export const isElementFocusable = (element: HTMLElement): boolean => {
  // Check if element is visible
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  
  // Check if element is disabled
  if ('disabled' in element && element.disabled) {
    return false;
  }
  
  // Check aria-disabled
  if (element.getAttribute('aria-disabled') === 'true') {
    return false;
  }
  
  // Check tabindex
  const tabIndex = element.tabIndex;
  if (tabIndex < 0) {
    return false;
  }
  
  return true;
};

/**
 * Announce text to screen readers
 */
export const announceToScreenReader = (
  message: string,
  priority: 'polite' | 'assertive' = 'polite'
): void => {
  const announcement = document.createElement('div');
  announcement.setAttribute('aria-live', priority);
  announcement.setAttribute('aria-atomic', 'true');
  announcement.className = 'sr-only';
  announcement.textContent = message;
  
  document.body.appendChild(announcement);
  
  // Remove after announcement
  setTimeout(() => {
    if (document.body.contains(announcement)) {
      document.body.removeChild(announcement);
    }
  }, 1000);
};