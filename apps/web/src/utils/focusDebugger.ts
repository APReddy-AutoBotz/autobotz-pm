/**
 * ging Utility
 * 
 * This utility helps diagnose input focus issues by tracking focus events,
 * component re-renders, and identifying potential causes of focus loss.
 */

export interface FocusEvent {
  timestamp: number;
  element: string;
  eventType: 'focus' | 'blur' | 'focusLoss';
  cause: 'user' | 'rerender' | 'script' | 'unknown';
  stackTrace?: string;
  elementId?: string;
  elementType?: string;
  elementValue?: string;
}

export interface RenderEvent {
  componentName: string;
  timestamp: number;
  props: Record<string, any>;
  state: Record<string, any>;
  renderCause: string;
}

export interface FocusReport {
  focusLossEvents: FocusEvent[];
  rerenderCount: number;
  suspiciousComponents: string[];
  recommendations: string[];
  totalEvents: number;
  sessionDuration: number;
}

class FocusDebugger {
  private focusEvents: FocusEvent[] = [];
  private renderEvents: RenderEvent[] = [];
  private isTracking = false;
  private sessionStart = Date.now();
  private activeElement: Element | null = null;
  private focusLossTimer: NodeJS.Timeout | null = null;

  /**
   * Start tracking focus events across the application
   */
  trackFocusEvents(): void {
    if (this.isTracking) {
      console.warn('[FocusDebugger] Already tracking focus events');
      return;
    }

    this.isTracking = true;
    this.sessionStart = Date.now();
    
    ;

    // Track focus events
    document.addEventListener('focusin', this.handleFocusIn.bind(this), true);
    document.addEventListener('focusout', this.handleFocusOut.bind(this), true);
    
    // Track input events to detect focus loss during typing
    document.addEventListener('input', this.handleInput.bind(this), true);
    document.addEventListener('keydown', this.handleKeyDown.bind(this), true);
    
    // Track DOM mutations that might affect focus
    const observer = new MutationObserver(this.handleMutation.bind(this));
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['id', 'class', 'tabindex']
    });

    // Store observer for cleanup
    (this as any).mutationObserver = observer;
  }

  /**
   * Stop tracking focus events
   */
  stopTracking(): void {
    if (!this.isTracking) return;

    this.isTracking = false;
    
    document.removeEventListener('focusin', this.handleFocusIn.bind(this), true);
    document.removeEventListener('focusout', this.handleFocusOut.bind(this), true);
    document.removeEventListener('input', this.handleInput.bind(this), true);
    document.removeEventListener('keydown', this.handleKeyDown.bind(this), true);
    
    if ((this as any).mutationObserver) {
      (this as any).mutationObserver.disconnect();
    }

    ;
  }

  private handleFocusIn(event: Event): void {
    const target = event.target as Element;
    this.activeElement = target;

    const focusEvent: FocusEvent = {
      timestamp: Date.now(),
      element: this.getElementDescription(target),
      eventType: 'focus',
      cause: 'user',
      elementId: target.id || undefined,
      elementType: target.tagName.toLowerCase(),
      elementValue: (target as HTMLInputElement).value || undefined
    };

    this.focusEvents.push(focusEvent);
    
    ;
  }

  private handleFocusOut(event: Event): void {
    const target = event.target as Element;
    
    const focusEvent: FocusEvent = {
      timestamp: Date.now(),
      element: this.getElementDescription(target),
      eventType: 'blur',
      cause: 'user',
      elementId: target.id || undefined,
      elementType: target.tagName.toLowerCase(),
      elementValue: (target as HTMLInputElement).value || undefined
    };

    this.focusEvents.push(focusEvent);
    
    ;
    
    // Clear active element
    this.activeElement = null;
  }

  private handleInput(event: Event): void {
    if (isTypingContext(event.target)) return;
    const target = event.target as HTMLInputElement;
    
    // Check if focus was lost unexpectedly during input
    if (this.focusLossTimer) {
      clearTimeout(this.focusLossTimer);
    }

    this.focusLossTimer = setTimeout(() => {
      if (document.activeElement !== target && this.activeElement === target) {
        const focusEvent: FocusEvent = {
          timestamp: Date.now(),
          element: this.getElementDescription(target),
          eventType: 'focusLoss',
          cause: 'unknown',
          elementId: target.id || undefined,
          elementType: target.tagName.toLowerCase(),
          elementValue: target.value || undefined,
          stackTrace: new Error().stack
        };

        this.focusEvents.push(focusEvent);
        
        console.warn('[FocusDebugger] Unexpected focus loss during input:', focusEvent);
      }
    }, 50); // Small delay to catch focus loss
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (isTypingContext(event.target)) return;
    const target = event.target as Element;
    
    // Track if typing causes focus loss
    if (target.tagName.toLowerCase() === 'input' || target.tagName.toLowerCase() === 'textarea') {
      setTimeout(() => {
        if (document.activeElement !== target) {
          const focusEvent: FocusEvent = {
            timestamp: Date.now(),
            element: this.getElementDescription(target),
            eventType: 'focusLoss',
            cause: 'rerender',
            elementId: target.id || undefined,
            elementType: target.tagName.toLowerCase(),
            elementValue: (target as HTMLInputElement).value || undefined,
            stackTrace: new Error().stack
          };

          this.focusEvents.push(focusEvent);
          
          console.warn('[FocusDebugger] Focus lost after keydown:', focusEvent);
        }
      }, 10);
    }
  }

  private handleMutation(mutations: MutationRecord[]): void {
    mutations.forEach(mutation => {
      if (mutation.type === 'childList') {
        // Check if the active element was removed
        if (this.activeElement && !document.contains(this.activeElement)) {
          const focusEvent: FocusEvent = {
            timestamp: Date.now(),
            element: this.getElementDescription(this.activeElement),
            eventType: 'focusLoss',
            cause: 'rerender',
            elementId: this.activeElement.id || undefined,
            elementType: this.activeElement.tagName.toLowerCase(),
            stackTrace: new Error().stack
          };

          this.focusEvents.push(focusEvent);
          
          console.warn('[FocusDebugger] Active element removed from DOM:', focusEvent);
          this.activeElement = null;
        }
      }
    });
  }

  /**
   * Log component re-renders for debugging
   */
  logRerenders(componentName: string, props: any, state: any, renderCause: string): void {
    const renderEvent: RenderEvent = {
      componentName,
      timestamp: Date.now(),
      props: this.sanitizeProps(props),
      state: this.sanitizeProps(state),
      renderCause
    };

    this.renderEvents.push(renderEvent);
    
    ;
  }

  /**
   * Identify components that might be causing focus issues
   */
  identifyFocusBreakers(): string[] {
    const suspiciousComponents: string[] = [];
    const focusLossEvents = this.focusEvents.filter(e => e.eventType === 'focusLoss');
    
    // Analyze render events around focus loss
    focusLossEvents.forEach(focusEvent => {
      const timeWindow = 100; // 100ms window
      const relatedRenders = this.renderEvents.filter(renderEvent => 
        Math.abs(renderEvent.timestamp - focusEvent.timestamp) < timeWindow
      );

      relatedRenders.forEach(render => {
        if (!suspiciousComponents.includes(render.componentName)) {
          suspiciousComponents.push(render.componentName);
        }
      });
    });

    return suspiciousComponents;
  }

  /**
   * Generate a comprehensive focus debugging report
   */
  generateReport(): FocusReport {
    const focusLossEvents = this.focusEvents.filter(e => e.eventType === 'focusLoss');
    const suspiciousComponents = this.identifyFocusBreakers();
    const recommendations = this.generateRecommendations(focusLossEvents, suspiciousComponents);

    const report: FocusReport = {
      focusLossEvents,
      rerenderCount: this.renderEvents.length,
      suspiciousComponents,
      recommendations,
      totalEvents: this.focusEvents.length,
      sessionDuration: Date.now() - this.sessionStart
    };

    console.group('[FocusDebugger] ging Report');
    console.log('📊 Total Events:', report.totalEvents);
    console.log('⚠️ Focus Loss Events:', report.focusLossEvents.length);
    console.log('🔄 Component Re-renders:', report.rerenderCount);
    console.log('🔍 Suspicious Components:', report.suspiciousComponents);
    console.log('💡 Recommendations:', report.recommendations);
    console.groupEnd();

    return report;
  }

  private generateRecommendations(focusLossEvents: FocusEvent[], suspiciousComponents: string[]): string[] {
    const recommendations: string[] = [];

    if (focusLossEvents.length > 0) {
      recommendations.push('Focus loss detected - investigate component re-renders');
    }

    if (suspiciousComponents.length > 0) {
      recommendations.push(`Check these components for unnecessary re-renders: ${suspiciousComponents.join(', ')}`);
    }

    if (focusLossEvents.some(e => e.cause === 'rerender')) {
      recommendations.push('React re-renders are causing focus loss - add React.memo or useCallback');
    }

    if (focusLossEvents.some(e => e.elementType === 'input')) {
      recommendations.push('Input fields losing focus - check for key prop issues or parent re-renders');
    }

    if (recommendations.length === 0) {
      recommendations.push('No obvious focus issues detected - check CSS or event handlers');
    }

    return recommendations;
  }

  private getElementDescription(element: Element): string {
    const tag = element.tagName.toLowerCase();
    const id = element.id ? `#${element.id}` : '';
    const classes = element.className ? `.${element.className.split(' ').join('.')}` : '';
    return `${tag}${id}${classes}`;
  }

  private sanitizeProps(obj: any): Record<string, any> {
    if (!obj || typeof obj !== 'object') return {};
    
    const sanitized: Record<string, any> = {};
    Object.keys(obj).forEach(key => {
      const value = obj[key];
      if (typeof value === 'function') {
        sanitized[key] = '[Function]';
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = '[Object]';
      } else {
        sanitized[key] = value;
      }
    });
    
    return sanitized;
  }

  /**
   * Clear all tracked events
   */
  clearEvents(): void {
    this.focusEvents = [];
    this.renderEvents = [];
    ;
  }

  /**
   * Get current focus events
   */
  getFocusEvents(): FocusEvent[] {
    return [...this.focusEvents];
  }

  /**
   * Get current render events
   */
  getRenderEvents(): RenderEvent[] {
    return [...this.renderEvents];
  }
}

// Create singleton instance
export const focusDebugger = new FocusDebugger();


if (typeof window !== 'undefined') {
  (window as any).focusDebugger = focusDebugger;
}

export default focusDebugger;