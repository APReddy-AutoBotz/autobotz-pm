/**
 * Focus Restoration Utility
 * 
 * This utility provides immediate workarounds for focus loss issues by:
 * - Detecting when focus is lost unexpectedly
 * - Automatically restoring focus to the previously active element
 * - Handling keyboard events to maintain focus during typing
 */

export interface FocusRestorationOptions {
  enabled?: boolean;
  restoreDelay?: number;
  maxRestoreAttempts?: number;
  debugMode?: boolean;
  excludeSelectors?: string[];
}

export interface FocusState {
  element: HTMLElement | null;
  selectionStart?: number;
  selectionEnd?: number;
  value?: string;
  timestamp: number;
}

class FocusRestorationManager {
  private isEnabled = true;
  private restoreDelay = 10; // ms
  private maxRestoreAttempts = 3;
  private debugMode = false;
  private excludeSelectors: string[] = [];
  
  private lastFocusedElement: HTMLElement | null = null;
  private lastFocusState: FocusState | null = null;
  private restoreAttempts = 0;
  private isRestoring = false;
  private focusLossTimer: NodeJS.Timeout | null = null;
  
  private eventListeners: Array<{
    element: Element | Document;
    event: string;
    handler: EventListener;
    options?: boolean | AddEventListenerOptions;
  }> = [];

  constructor(options: FocusRestorationOptions = {}) {
    this.configure(options);
  }

  /**
   * Configure the focus restoration manager
   */
  configure(options: FocusRestorationOptions): void {
    this.isEnabled = options.enabled ?? true;
    this.restoreDelay = options.restoreDelay ?? 10;
    this.maxRestoreAttempts = options.maxRestoreAttempts ?? 3;
    this.debugMode = options.debugMode ?? false;
    this.excludeSelectors = options.excludeSelectors ?? [];
    
    if (this.debugMode) {
      console.log('[FocusRestoration] Configured with options:', options);
    }
  }

  /**
   * Start monitoring and restoring focus
   */
  start(): void {
    if (!this.isEnabled) {
      console.warn('[FocusRestoration] Focus restoration is disabled');
      return;
    }

    this.stop(); // Clean up any existing listeners
    
    // Track focus events
    this.addEventListeners();
    
    if (this.debugMode) {
      console.log('[FocusRestoration] Started focus restoration monitoring');
    }
  }

  /**
   * Stop monitoring focus
   */
  stop(): void {
    this.removeEventListeners();
    
    if (this.focusLossTimer) {
      clearTimeout(this.focusLossTimer);
      this.focusLossTimer = null;
    }
    
    if (this.debugMode) {
      console.log('[FocusRestoration] Stopped focus restoration monitoring');
    }
  }

  /**
   * Add all necessary event listeners
   */
  private addEventListeners(): void {
    // Focus tracking
    this.addEventListener(document, 'focusin', this.handleFocusIn.bind(this), true);
    this.addEventListener(document, 'focusout', this.handleFocusOut.bind(this), true);
    
    // Input event tracking for focus loss detection
    this.addEventListener(document, 'input', this.handleInput.bind(this), true);
    this.addEventListener(document, 'keydown', this.handleKeyDown.bind(this), true);
    
    // DOM mutation tracking
    const observer = new MutationObserver(this.handleMutation.bind(this));
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    // Store observer for cleanup
    (this as any).mutationObserver = observer;
  }

  /**
   * Remove all event listeners
   */
  private removeEventListeners(): void {
    this.eventListeners.forEach(({ element, event, handler, options }) => {
      element.removeEventListener(event, handler, options);
    });
    this.eventListeners = [];
    
    if ((this as any).mutationObserver) {
      (this as any).mutationObserver.disconnect();
      delete (this as any).mutationObserver;
    }
  }

  /**
   * Helper to add event listener and track it for cleanup
   */
  private addEventListener(
    element: Element | Document,
    event: string,
    handler: EventListener,
    options?: boolean | AddEventListenerOptions
  ): void {
    element.addEventListener(event, handler, options);
    this.eventListeners.push({ element, event, handler, options });
  }

  /**
   * Handle focus in events
   */
  private handleFocusIn(event: Event): void {
    const target = event.target as HTMLElement;
    
    if (!this.shouldTrackElement(target)) {
      return;
    }
    
    this.saveFocusState(target);
    this.restoreAttempts = 0; // Reset attempts on successful focus
    
    if (this.debugMode) {
      console.log('[FocusRestoration] Focus gained:', this.getElementDescription(target));
    }
  }

  /**
   * Handle focus out events
   */
  private handleFocusOut(event: Event): void {
    const target = event.target as HTMLElement;
    
    if (!this.shouldTrackElement(target)) {
      return;
    }
    
    // Save the state before losing focus
    this.saveFocusState(target);
    
    if (this.debugMode) {
      console.log('[FocusRestoration] Focus lost:', this.getElementDescription(target));
    }
  }

  /**
   * Handle input events to detect unexpected focus loss
   */
  private handleInput(event: Event): void {
    if (isTypingContext(event.target)) return;
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    
    if (!this.shouldTrackElement(target)) {
      return;
    }
    
    // Clear any existing timer
    if (this.focusLossTimer) {
      clearTimeout(this.focusLossTimer);
    }
    
    // Check for focus loss after a short delay
    this.focusLossTimer = setTimeout(() => {
      if (document.activeElement !== target && this.lastFocusedElement === target) {
        this.handleUnexpectedFocusLoss(target);
      }
    }, this.restoreDelay);
  }

  /**
   * Handle keydown events to maintain focus during typing
   */
  private handleKeyDown(event: Event): void {
    if (isTypingContext(event.target)) return;
    const keyboardEvent = event as KeyboardEvent;
    const target = keyboardEvent.target as HTMLElement;
    
    if (!this.shouldTrackElement(target)) {
      return;
    }
    
    // Save current state before potential focus loss
    this.saveFocusState(target);
    
    // Check for focus loss after keydown
    setTimeout(() => {
      if (document.activeElement !== target && this.lastFocusedElement === target) {
        this.handleUnexpectedFocusLoss(target);
      }
    }, this.restoreDelay);
  }

  /**
   * Handle DOM mutations that might affect focus
   */
  private handleMutation(mutations: MutationRecord[]): void {
    mutations.forEach(mutation => {
      if (mutation.type === 'childList') {
        // Check if the last focused element was removed
        if (this.lastFocusedElement && !document.contains(this.lastFocusedElement)) {
          if (this.debugMode) {
            console.warn('[FocusRestoration] Focused element removed from DOM');
          }
          
          // Try to find a similar element to restore focus to
          this.handleElementRemoval();
        }
      }
    });
  }

  /**
   * Handle unexpected focus loss
   */
  private handleUnexpectedFocusLoss(originalElement: HTMLElement): void {
    if (this.isRestoring || this.restoreAttempts >= this.maxRestoreAttempts) {
      return;
    }
    
    if (this.debugMode) {
      console.warn('[FocusRestoration] Unexpected focus loss detected, attempting restore');
    }
    
    this.restoreFocus(originalElement);
  }

  /**
   * Handle when focused element is removed from DOM
   */
  private handleElementRemoval(): void {
    if (!this.lastFocusState) {
      return;
    }
    
    // Try to find a similar element by ID, name, or type
    const similarElement = this.findSimilarElement(this.lastFocusState);
    
    if (similarElement) {
      if (this.debugMode) {
        console.log('[FocusRestoration] Found similar element, restoring focus');
      }
      
      this.restoreFocus(similarElement);
    }
  }

  /**
   * Restore focus to the specified element
   */
  private restoreFocus(element: HTMLElement): void {
    if (this.isRestoring) {
      return;
    }
    
    this.isRestoring = true;
    this.restoreAttempts++;
    
    try {
      // Focus the element
      element.focus();
      
      // Restore selection if it's an input element
      if (this.lastFocusState && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
        if (typeof this.lastFocusState.selectionStart === 'number' && 
            typeof this.lastFocusState.selectionEnd === 'number') {
          element.setSelectionRange(this.lastFocusState.selectionStart, this.lastFocusState.selectionEnd);
        }
      }
      
      if (this.debugMode) {
        console.log('[FocusRestoration] Successfully restored focus to:', this.getElementDescription(element));
      }
      
    } catch (error) {
      if (this.debugMode) {
        console.error('[FocusRestoration] Failed to restore focus:', error);
      }
    } finally {
      this.isRestoring = false;
    }
  }

  /**
   * Save the current focus state
   */
  private saveFocusState(element: HTMLElement): void {
    this.lastFocusedElement = element;
    
    const focusState: FocusState = {
      element,
      timestamp: Date.now()
    };
    
    // Save selection state for input elements
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      focusState.selectionStart = element.selectionStart ?? undefined;
      focusState.selectionEnd = element.selectionEnd ?? undefined;
      focusState.value = element.value;
    }
    
    this.lastFocusState = focusState;
  }

  /**
   * Find a similar element when the original is removed
   */
  private findSimilarElement(focusState: FocusState): HTMLElement | null {
    if (!focusState.element) {
      return null;
    }
    
    const original = focusState.element;
    
    // Try to find by ID
    if (original.id) {
      const byId = document.getElementById(original.id);
      if (byId && byId !== original) {
        return byId as HTMLElement;
      }
    }
    
    // Try to find by name attribute
    if (original instanceof HTMLInputElement && original.name) {
      const byName = document.querySelector(`input[name="${original.name}"]`) as HTMLInputElement;
      if (byName && byName !== original) {
        return byName;
      }
    }
    
    // Try to find by type and similar attributes
    const tagName = original.tagName.toLowerCase();
    const type = original instanceof HTMLInputElement ? original.type : null;
    
    let selector = tagName;
    if (type) {
      selector += `[type="${type}"]`;
    }
    
    const candidates = document.querySelectorAll(selector);
    for (const candidate of candidates) {
      if (candidate !== original && this.shouldTrackElement(candidate as HTMLElement)) {
        return candidate as HTMLElement;
      }
    }
    
    return null;
  }

  /**
   * Check if an element should be tracked for focus restoration
   */
  private shouldTrackElement(element: HTMLElement): boolean {
    if (!element) {
      return false;
    }
    
    // Check if element is focusable
    const focusableElements = ['input', 'textarea', 'select', 'button'];
    const tagName = element.tagName.toLowerCase();
    
    if (!focusableElements.includes(tagName) && !element.hasAttribute('tabindex')) {
      return false;
    }
    
    // Check exclude selectors
    for (const selector of this.excludeSelectors) {
      if (element.matches(selector)) {
        return false;
      }
    }
    
    // Don't track disabled elements
    if ((element as any).disabled) {
      return false;
    }
    
    return true;
  }

  /**
   * Get a description of an element for debugging
   */
  private getElementDescription(element: HTMLElement): string {
    const tag = element.tagName.toLowerCase();
    const id = element.id ? `#${element.id}` : '';
    const classes = element.className ? `.${element.className.split(' ').join('.')}` : '';
    const type = (element as HTMLInputElement).type ? `[type="${(element as HTMLInputElement).type}"]` : '';
    
    return `${tag}${type}${id}${classes}`;
  }

  /**
   * Get current focus state for debugging
   */
  getFocusState(): FocusState | null {
    return this.lastFocusState;
  }

  /**
   * Manually trigger focus restoration
   */
  triggerRestore(): boolean {
    if (this.lastFocusedElement && document.contains(this.lastFocusedElement)) {
      this.restoreFocus(this.lastFocusedElement);
      return true;
    }
    
    return false;
  }

  /**
   * Track active element for focus restoration
   */
  trackActiveElement(): HTMLElement | null {
    return this.lastFocusedElement;
  }

  /**
   * Restore focus to the last active element
   */
  restore(): boolean {
    return this.triggerRestore();
  }
}

// Create singleton instance
export const focusRestorationManager = new FocusRestorationManager({
  enabled: true,
  restoreDelay: 10,
  maxRestoreAttempts: 3,
  debugMode: process.env.NODE_ENV === 'development',
  excludeSelectors: [
    '[data-no-focus-restore]',
    '.no-focus-restore',
    'button[type="submit"]' // Don't restore focus to submit buttons
  ]
});


if (typeof window !== 'undefined') {
  (window as any).focusRestorationManager = focusRestorationManager;
}

export default focusRestorationManager;