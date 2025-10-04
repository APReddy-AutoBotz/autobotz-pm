/**
 * Accessibility Utilities
 * 
 * Comprehensive utilities for managing accessibility features across the platform.
 */

// ARIA live region types
export type AriaLiveType = 'polite' | 'assertive' | 'off';

// Screen reader announcement priorities
export type AnnouncementPriority = 'low' | 'medium' | 'high';

/**
 * Creates and manages ARIA live regions for dynamic content announcements
 */
export class LiveRegionManager {
  private static instance: LiveRegionManager;
  private politeRegion: HTMLElement | null = null;
  private assertiveRegion: HTMLElement | null = null;

  private constructor() {
    this.createLiveRegions();
  }

  public static getInstance(): LiveRegionManager {
    if (!LiveRegionManager.instance) {
      LiveRegionManager.instance = new LiveRegionManager();
    }
    return LiveRegionManager.instance;
  }

  private createLiveRegions(): void {
    // Create polite live region
    this.politeRegion = document.createElement('div');
    this.politeRegion.setAttribute('aria-live', 'polite');
    this.politeRegion.setAttribute('aria-atomic', 'true');
    this.politeRegion.setAttribute('class', 'sr-only');
    this.politeRegion.setAttribute('id', 'live-region-polite');
    document.body.appendChild(this.politeRegion);

    // Create assertive live region
    this.assertiveRegion = document.createElement('div');
    this.assertiveRegion.setAttribute('aria-live', 'assertive');
    this.assertiveRegion.setAttribute('aria-atomic', 'true');
    this.assertiveRegion.setAttribute('class', 'sr-only');
    this.assertiveRegion.setAttribute('id', 'live-region-assertive');
    document.body.appendChild(this.assertiveRegion);
  }

  /**
   * Announces a message to screen readers
   */
  public announce(message: string, priority: AnnouncementPriority = 'medium'): void {
    const region = priority === 'high' ? this.assertiveRegion : this.politeRegion;
    
    if (region) {
      // Clear previous message
      region.textContent = '';
      
      // Add new message after a brief delay to ensure it's announced
      setTimeout(() => {
        region.textContent = message;
      }, 100);

      // Clear message after announcement
      setTimeout(() => {
        region.textContent = '';
      }, 1000);
    }
  }

  /**
   * Announces form validation errors
   */
  public announceError(fieldName: string, error: string): void {
    this.announce(`Error in ${fieldName}: ${error}`, 'high');
  }

  /**
   * Announces successful actions
   */
  public announceSuccess(message: string): void {
    this.announce(`Success: ${message}`, 'medium');
  }

  /**
   * Announces loading states
   */
  public announceLoading(message: string = 'Loading'): void {
    this.announce(message, 'low');
  }

  /**
   * Announces completion of loading
   */
  public announceLoadingComplete(message: string = 'Content loaded'): void {
    this.announce(message, 'low');
  }
}

/**
 * Focus management utilities
 */
export class FocusManager {
  private static focusStack: HTMLElement[] = [];

  /**
   * Saves the currently focused element to the focus stack
   */
  public static saveFocus(): void {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement && activeElement !== document.body) {
      this.focusStack.push(activeElement);
    }
  }

  /**
   * Restores focus to the last saved element
   */
  public static restoreFocus(): void {
    const lastFocused = this.focusStack.pop();
    if (lastFocused && typeof lastFocused.focus === 'function') {
      try {
        lastFocused.focus();
      } catch (error) {
        console.warn('Failed to restore focus:', error);
      }
    }
  }

  /**
   * Traps focus within a container element
   */
  public static trapFocus(container: HTMLElement): () => void {
    const focusableElements = this.getFocusableElements(container);
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      if (event.shiftKey) {
        // Shift + Tab
        if (document.activeElement === firstElement) {
          event.preventDefault();
          lastElement?.focus();
        }
      } else {
        // Tab
        if (document.activeElement === lastElement) {
          event.preventDefault();
          firstElement?.focus();
        }
      }
    };

    container.addEventListener('keydown', handleTabKey);

    // Focus first element
    firstElement?.focus();

    // Return cleanup function
    return () => {
      container.removeEventListener('keydown', handleTabKey);
    };
  }

  /**
   * Gets all focusable elements within a container
   */
  public static getFocusableElements(container: HTMLElement): HTMLElement[] {
    const focusableSelectors = [
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      'a[href]',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]'
    ].join(', ');

    return Array.from(container.querySelectorAll(focusableSelectors)) as HTMLElement[];
  }

  /**
   * Moves focus to the next focusable element
   */
  public static focusNext(): void {
    const focusableElements = this.getFocusableElements(document.body);
    const currentIndex = focusableElements.indexOf(document.activeElement as HTMLElement);
    const nextIndex = (currentIndex + 1) % focusableElements.length;
    focusableElements[nextIndex]?.focus();
  }

  /**
   * Moves focus to the previous focusable element
   */
  public static focusPrevious(): void {
    const focusableElements = this.getFocusableElements(document.body);
    const currentIndex = focusableElements.indexOf(document.activeElement as HTMLElement);
    const prevIndex = currentIndex <= 0 ? focusableElements.length - 1 : currentIndex - 1;
    focusableElements[prevIndex]?.focus();
  }
}

/**
 * Keyboard navigation utilities
 */
export class KeyboardNavigationManager {
  /**
   * Handles arrow key navigation for lists and grids
   */
  public static handleArrowNavigation(
    event: KeyboardEvent,
    items: HTMLElement[],
    currentIndex: number,
    orientation: 'horizontal' | 'vertical' | 'grid' = 'vertical',
    gridColumns?: number
  ): number {
    let newIndex = currentIndex;

    switch (event.key) {
      case 'ArrowDown':
        if (orientation === 'vertical' || orientation === 'grid') {
          event.preventDefault();
          if (orientation === 'grid' && gridColumns) {
            newIndex = Math.min(currentIndex + gridColumns, items.length - 1);
          } else {
            newIndex = Math.min(currentIndex + 1, items.length - 1);
          }
        }
        break;

      case 'ArrowUp':
        if (orientation === 'vertical' || orientation === 'grid') {
          event.preventDefault();
          if (orientation === 'grid' && gridColumns) {
            newIndex = Math.max(currentIndex - gridColumns, 0);
          } else {
            newIndex = Math.max(currentIndex - 1, 0);
          }
        }
        break;

      case 'ArrowRight':
        if (orientation === 'horizontal' || orientation === 'grid') {
          event.preventDefault();
          newIndex = Math.min(currentIndex + 1, items.length - 1);
        }
        break;

      case 'ArrowLeft':
        if (orientation === 'horizontal' || orientation === 'grid') {
          event.preventDefault();
          newIndex = Math.max(currentIndex - 1, 0);
        }
        break;

      case 'Home':
        event.preventDefault();
        newIndex = 0;
        break;

      case 'End':
        event.preventDefault();
        newIndex = items.length - 1;
        break;
    }

    if (newIndex !== currentIndex && items[newIndex]) {
      items[newIndex].focus();
    }

    return newIndex;
  }
}

/**
 * ARIA utilities for dynamic content
 */
export class AriaUtils {
  /**
   * Generates a unique ID for ARIA relationships
   */
  public static generateId(prefix: string = 'aria'): string {
    return `${prefix}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Sets up ARIA relationships between elements
   */
  public static linkElements(
    trigger: HTMLElement,
    target: HTMLElement,
    relationship: 'describedby' | 'labelledby' | 'controls' | 'owns'
  ): void {
    if (!target.id) {
      target.id = this.generateId();
    }

    const existingValue = trigger.getAttribute(`aria-${relationship}`) || '';
    const newValue = existingValue ? `${existingValue} ${target.id}` : target.id;
    trigger.setAttribute(`aria-${relationship}`, newValue);
  }

  /**
   * Updates ARIA expanded state
   */
  public static setExpanded(element: HTMLElement, expanded: boolean): void {
    element.setAttribute('aria-expanded', expanded.toString());
  }

  /**
   * Updates ARIA selected state
   */
  public static setSelected(element: HTMLElement, selected: boolean): void {
    element.setAttribute('aria-selected', selected.toString());
  }

  /**
   * Updates ARIA pressed state for toggle buttons
   */
  public static setPressed(element: HTMLElement, pressed: boolean): void {
    element.setAttribute('aria-pressed', pressed.toString());
  }

  /**
   * Updates ARIA checked state
   */
  public static setChecked(element: HTMLElement, checked: boolean | 'mixed'): void {
    element.setAttribute('aria-checked', checked.toString());
  }

  /**
   * Sets ARIA busy state for loading content
   */
  public static setBusy(element: HTMLElement, busy: boolean): void {
    element.setAttribute('aria-busy', busy.toString());
  }

  /**
   * Sets ARIA live region properties
   */
  public static setLiveRegion(
    element: HTMLElement,
    live: AriaLiveType,
    atomic: boolean = true
  ): void {
    element.setAttribute('aria-live', live);
    element.setAttribute('aria-atomic', atomic.toString());
  }
}

/**
 * Screen reader utilities
 */
export class ScreenReaderUtils {
  /**
   * Creates screen reader only text
   */
  public static createSROnlyText(text: string): HTMLSpanElement {
    const span = document.createElement('span');
    span.className = 'sr-only';
    span.textContent = text;
    return span;
  }

  /**
   * Adds screen reader context to icon buttons
   */
  public static addIconButtonLabel(
    button: HTMLElement,
    label: string,
    description?: string
  ): void {
    button.setAttribute('aria-label', label);
    if (description) {
      const descId = AriaUtils.generateId('desc');
      const descElement = document.createElement('span');
      descElement.id = descId;
      descElement.className = 'sr-only';
      descElement.textContent = description;
      button.appendChild(descElement);
      button.setAttribute('aria-describedby', descId);
    }
  }

  /**
   * Announces page changes for single-page applications
   */
  public static announcePageChange(pageTitle: string): void {
    const liveRegion = LiveRegionManager.getInstance();
    liveRegion.announce(`Navigated to ${pageTitle}`, 'medium');
    
    // Also update document title
    document.title = `${pageTitle} - AutoBotZ PM`;
  }

  /**
   * Announces dynamic content changes
   */
  public static announceContentChange(message: string, priority: AnnouncementPriority = 'medium'): void {
    const liveRegion = LiveRegionManager.getInstance();
    liveRegion.announce(message, priority);
  }
}

/**
 * Accessibility testing utilities
 */
export class AccessibilityTester {
  /**
   * Checks if an element has proper ARIA labels
   */
  public static hasAccessibleName(element: HTMLElement): boolean {
    return !!(
      element.getAttribute('aria-label') ||
      element.getAttribute('aria-labelledby') ||
      element.textContent?.trim() ||
      (element as HTMLInputElement).placeholder ||
      element.getAttribute('title')
    );
  }

  /**
   * Checks if interactive elements are keyboard accessible
   */
  public static isKeyboardAccessible(element: HTMLElement): boolean {
    const tabIndex = element.getAttribute('tabindex');
    const isNativelyFocusable = [
      'button', 'input', 'select', 'textarea', 'a'
    ].includes(element.tagName.toLowerCase());
    
    return isNativelyFocusable || (tabIndex !== null && tabIndex !== '-1');
  }

  /**
   * Validates color contrast (basic check)
   */
  public static hasGoodContrast(element: HTMLElement): boolean {
    const styles = window.getComputedStyle(element);
    const color = styles.color;
    const backgroundColor = styles.backgroundColor;
    
    // This is a simplified check - in production, use a proper contrast calculation
    return color !== backgroundColor;
  }

  /**
   * Runs basic accessibility checks on an element
   */
  public static auditElement(element: HTMLElement): {
    hasAccessibleName: boolean;
    isKeyboardAccessible: boolean;
    hasGoodContrast: boolean;
    issues: string[];
  } {
    const issues: string[] = [];
    const hasAccessibleName = this.hasAccessibleName(element);
    const isKeyboardAccessible = this.isKeyboardAccessible(element);
    const hasGoodContrast = this.hasGoodContrast(element);

    if (!hasAccessibleName) {
      issues.push('Element lacks accessible name');
    }
    if (!isKeyboardAccessible) {
      issues.push('Element is not keyboard accessible');
    }
    if (!hasGoodContrast) {
      issues.push('Element may have poor color contrast');
    }

    return {
      hasAccessibleName,
      isKeyboardAccessible,
      hasGoodContrast,
      issues
    };
  }
}

// Initialize live regions when the module loads
if (typeof window !== 'undefined') {
  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      LiveRegionManager.getInstance();
    });
  } else {
    LiveRegionManager.getInstance();
  }
}

// Classes are already exported individually above