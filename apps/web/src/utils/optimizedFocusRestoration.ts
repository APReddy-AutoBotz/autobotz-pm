/**
 * Optimized Focus Restoration
 * 
 * Performance-optimized version of focus restoration with:
 * - Debounced restoration attempts
 * - Memory-efficient state management
 * - Configurable performance limits
 * - Smart restoration logic
 */

import { focusPerformanceMonitor } from './focusPerformanceMonitor';

export interface OptimizedFocusState {
  element: HTMLElement;
  selectionStart?: number;
  selectionEnd?: number;
  timestamp: number;
}

export interface OptimizedRestorationOptions {
  enabled?: boolean;
  restoreDelay?: number;
  maxRestoreAttempts?: number;
  debounceDelay?: number;
  enablePerformanceMonitoring?: boolean;
  smartRestoration?: boolean;
  excludeSelectors?: string[];
}

class OptimizedFocusRestorationManager {
  private isEnabled = true;
  private restoreDelay = 5; // Reduced delay
  private maxRestoreAttempts = 2; // Reduced attempts
  private debounceDelay = 50;
  private enablePerformanceMonitoring = true;
  private smartRestoration = true;
  private excludeSelectors: string[] = [];
  
  private lastFocusedElement: HTMLElement | null = null;
  private lastFocusState: OptimizedFocusState | null = null;
  private restoreAttempts = 0;
  private isRestoring = false;
  
  private debounceTimers = new Map<string, NodeJS.Timeout>();
  private eventListeners: Array<{
    element: Element | Document;
    event: string;
    handler: EventListener;
    options?: boolean | AddEventListenerOptions;
  }> = [];

  constructor(options: OptimizedRestorationOptions = {}) {
    this.configure(options);
  }

  /**
   * Configure the optimized restoration manager
   */
  configure(options: OptimizedRestorationOptions): void {
    this.isEnabled = options.enabled ?? true;
    this.restoreDelay = options.restoreDelay ?? 5;
    this.maxRestoreAttempts = options.maxRestoreAttempts ?? 2;
    this.debounceDelay = options.debounceDelay ?? 50;
    this.enablePerformanceMonitoring = options.enablePerformanceMonitoring ?? true;
    this.smartRestoration = options.smartRestoration ?? true;
    this.excludeSelectors = options.excludeSelectors ?? [];
  }

  /**
   * Start optimized focus restoration
   */
  start(): void {
    if (!this.isEnabled) {
      console.warn('[OptimizedFocusRestoration] Focus restoration is disabled');
      return;
    }

    this.stop(); // Clean up any existing listeners
    
    if (this.enablePerformanceMonitoring) {
      focusPerformanceMonitor.startMonitoring();
    }
    
    this.addOptimizedEventListeners();
    
    console.log('[OptimizedFocusRestoration] Started optimized focus restoration');
  }

  /**
   * Stop restoration and cleanup
   */
  stop(): void {
    this.removeEventListeners();
    
    // Clear all debounce timers
    this.debounceTimers.forEach(timer => clearTimeout(timer));
    this.debounceTimers.clear();
    
    if (this.enablePerformanceMonitoring) {
      const metrics = focusPerformanceMonitor.stopMonitoring();
      console.log('[OptimizedFocusRestoration] Performance metrics:', metrics);
    }
    
    console.log('[OptimizedFocusRestoration] Stopped optimized focus restoration');
  }

  /**
   * Add optimized event listeners with debouncing
   */
  private addOptimizedEventListeners(): void {
    // Focus tracking with debouncing
    this.addDebouncedListener(document, 'focusin', this.handleFocusIn.bind(this), 'focusin');
    this.addDebouncedListener(document, 'focusout', this.handleFocusOut.bind(this), 'focusout');
    
    // Input tracking with smart debouncing
    this.addDebouncedListener(document, 'input', this.handleInput.bind(this), 'input');
    this.addDebouncedListener(document, 'keydown', this.handleKeyDown.bind(this), 'keydown');
  }

  /**
   * Add debounced event listener
   */
  private addDebouncedListener(
    element: Element | Document,
    event: string,
    handler: (event: Event) => void,
    debounceKey: string
  ): void {
    const debouncedHandler = (event: Event) => {
      // Clear existing timer for this event type
      if (this.debounceTimers.has(debounceKey)) {
        clearTimeout(this.debounceTimers.get(debounceKey)!);
      }
      
      // Set new timer
      const timer = setTimeout(() => {
        this.debounceTimers.delete(debounceKey);
        
        // Execute handler with performance monitoring
        if (this.enablePerformanceMonitoring) {
          focusPerformanceMonitor.measureEventHandler(
            event.type as any,
            () => handler(event)
          );
        } else {
          handler(event);
        }
      }, this.debounceDelay);
      
      this.debounceTimers.set(debounceKey, timer);
    };

    element.addEventListener(event, debouncedHandler, true);
    this.eventListeners.push({ element, event, handler: debouncedHandler, options: true });
  }

  /**
   * Remove all event listeners
   */
  private removeEventListeners(): void {
    this.eventListeners.forEach(({ element, event, handler, options }) => {
      element.removeEventListener(event, handler, options);
    });
    this.eventListeners = [];
  }

  /**
   * Optimized focus in handler
   */
  private handleFocusIn(event: Event): void {
    const target = event.target as HTMLElement;
    
    if (!this.shouldTrackElement(target)) {
      return;
    }
    
    this.saveOptimizedFocusState(target);
    this.restoreAttempts = 0; // Reset attempts on successful focus
  }

  /**
   * Optimized focus out handler
   */
  private handleFocusOut(event: Event): void {
    const target = event.target as HTMLElement;
    
    if (!this.shouldTrackElement(target)) {
      return;
    }
    
    // Save state before losing focus
    this.saveOptimizedFocusState(target);
  }

  /**
   * Optimized input handler with smart restoration
   */
  private handleInput(event: Event): void {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    
    if (!this.shouldTrackElement(target)) {
      return;
    }
    
    // Smart restoration - only check if we suspect focus loss
    if (this.smartRestoration) {
      this.scheduleSmartFocusCheck(target);
    } else {
      this.scheduleFocusCheck(target);
    }
  }

  /**
   * Optimized keydown handler
   */
  private handleKeyDown(event: Event): void {
    const target = event.target as HTMLElement;
    
    if (!this.shouldTrackElement(target)) {
      return;
    }
    
    // Save state before potential focus loss
    this.saveOptimizedFocusState(target);
    
    // Quick focus check for typing events
    this.scheduleFocusCheck(target);
  }

  /**
   * Schedule smart focus check (only when needed)
   */
  private scheduleSmartFocusCheck(target: HTMLElement): void {
    // Only check if there are signs of potential focus loss
    const shouldCheck = this.detectPotentialFocusLoss(target);
    
    if (shouldCheck) {
      this.scheduleFocusCheck(target);
    }
  }

  /**
   * Detect potential focus loss indicators
   */
  private detectPotentialFocusLoss(target: HTMLElement): boolean {
    // Check if element is likely to lose focus
    const parent = target.parentElement;
    
    // Check for React-like patterns that might cause re-renders
    if (parent && (
      parent.hasAttribute('data-reactroot') ||
      parent.className.includes('react') ||
      target.hasAttribute('data-react')
    )) {
      return true;
    }
    
    // Check if element has unstable attributes
    if (!target.id && !(target as HTMLInputElement).name && target.className.includes('dynamic')) {
      return true;
    }
    
    return false;
  }

  /**
   * Schedule focus check with debouncing
   */
  private scheduleFocusCheck(target: HTMLElement): void {
    const checkKey = `focus-check-${target.tagName}-${target.id || 'no-id'}`;
    
    // Clear existing check
    if (this.debounceTimers.has(checkKey)) {
      clearTimeout(this.debounceTimers.get(checkKey)!);
    }
    
    // Schedule new check
    const timer = setTimeout(() => {
      this.debounceTimers.delete(checkKey);
      
      if (document.activeElement !== target && this.lastFocusedElement === target) {
        this.handleOptimizedFocusLoss(target);
      }
    }, this.restoreDelay);
    
    this.debounceTimers.set(checkKey, timer);
  }

  /**
   * Handle optimized focus loss
   */
  private handleOptimizedFocusLoss(originalElement: HTMLElement): void {
    if (this.isRestoring || this.restoreAttempts >= this.maxRestoreAttempts) {
      return;
    }
    
    if (this.enablePerformanceMonitoring) {
      focusPerformanceMonitor.measureFocusRestoration(() => {
        this.performOptimizedRestore(originalElement);
      });
    } else {
      this.performOptimizedRestore(originalElement);
    }
  }

  /**
   * Perform optimized focus restoration
   */
  private performOptimizedRestore(element: HTMLElement): void {
    if (this.isRestoring) {
      return;
    }
    
    this.isRestoring = true;
    this.restoreAttempts++;
    
    try {
      // Quick validation
      if (!document.contains(element) || element.hasAttribute('disabled')) {
        return;
      }
      
      // Focus the element
      element.focus();
      
      // Restore selection efficiently
      if (this.lastFocusState && 
          (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
        
        const { selectionStart, selectionEnd } = this.lastFocusState;
        
        if (typeof selectionStart === 'number' && typeof selectionEnd === 'number') {
          // Use requestAnimationFrame for smooth restoration
          requestAnimationFrame(() => {
            try {
              element.setSelectionRange(selectionStart, selectionEnd);
            } catch (e) {
              // Ignore selection errors
            }
          });
        }
      }
      
    } catch (error) {
      // Silently handle errors to avoid performance impact
    } finally {
      this.isRestoring = false;
    }
  }

  /**
   * Save optimized focus state (minimal data)
   */
  private saveOptimizedFocusState(element: HTMLElement): void {
    this.lastFocusedElement = element;
    
    const focusState: OptimizedFocusState = {
      element,
      timestamp: Date.now()
    };
    
    // Only save selection for input elements
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      focusState.selectionStart = element.selectionStart ?? undefined;
      focusState.selectionEnd = element.selectionEnd ?? undefined;
    }
    
    this.lastFocusState = focusState;
  }

  /**
   * Optimized element tracking check
   */
  private shouldTrackElement(element: HTMLElement): boolean {
    if (!element) return false;
    
    // Quick tag check
    const tagName = element.tagName;
    if (tagName !== 'INPUT' && tagName !== 'TEXTAREA' && tagName !== 'SELECT' && 
        tagName !== 'BUTTON' && !element.hasAttribute('tabindex')) {
      return false;
    }
    
    // Quick exclude check
    if (this.excludeSelectors.length > 0) {
      for (const selector of this.excludeSelectors) {
        if (element.matches(selector)) {
          return false;
        }
      }
    }
    
    // Quick disabled check
    return !(element as any).disabled;
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics() {
    return this.enablePerformanceMonitoring 
      ? focusPerformanceMonitor.getSnapshot()
      : null;
  }

  /**
   * Get current state for debugging
   */
  getState() {
    return {
      isEnabled: this.isEnabled,
      lastFocusedElement: this.lastFocusedElement?.tagName || null,
      restoreAttempts: this.restoreAttempts,
      isRestoring: this.isRestoring,
      activeTimers: this.debounceTimers.size,
      performanceMetrics: this.getPerformanceMetrics()
    };
  }

  /**
   * Manually trigger optimized restore
   */
  triggerOptimizedRestore(): boolean {
    if (this.lastFocusedElement && document.contains(this.lastFocusedElement)) {
      this.performOptimizedRestore(this.lastFocusedElement);
      return true;
    }
    
    return false;
  }
}

// Create singleton instance with optimized defaults
export const optimizedFocusRestorationManager = new OptimizedFocusRestorationManager({
  enabled: true,
  restoreDelay: 5,
  maxRestoreAttempts: 2,
  debounceDelay: 50,
  enablePerformanceMonitoring: process.env.NODE_ENV === 'development',
  smartRestoration: true,
  excludeSelectors: [
    '[data-no-focus-restore]',
    '.no-focus-restore',
    'button[type="submit"]'
  ]
});


if (typeof window !== 'undefined') {
  (window as any).optimizedFocusRestorationManager = optimizedFocusRestorationManager;
}

export default optimizedFocusRestorationManager;