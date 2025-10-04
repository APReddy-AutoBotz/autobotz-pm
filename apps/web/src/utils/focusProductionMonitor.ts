// Client-side focus monitoring for production
export interface FocusEventData {
  type: 'focus' | 'blur' | 'focus_loss' | 'restoration' | 'error';
  element: string;
  component?: string;
  cause?: 'user' | 'rerender' | 'script' | 'unknown';
  metadata?: Record<string, any>;
  stackTrace?: string;
}

export class FocusProductionMonitor {
  private events: Array<FocusEventData & { timestamp: number; sessionId: string; url: string; userAgent: string }> = [];
  private config = {
    batchSize: 50,
    flushInterval: 30000, // 30 seconds
    endpoint: '/api/monitoring/focus-events',
    enabled: true,
    sampleRate: 1.0 // Sample 100% of events by default
  };
  
  private sessionId: string;
  private flushTimer: number | null = null;
  private isDestroyed = false;

  constructor(config?: Partial<typeof FocusProductionMonitor.prototype.config>) {
    this.config = { ...this.config, ...config };
    this.sessionId = this.generateSessionId();
    
    if (this.config.enabled) {
      this.initialize();
    }
  }

  private initialize(): void {
    // Set up automatic flushing
    this.flushTimer = window.setInterval(() => {
      this.flush();
    }, this.config.flushInterval);

    // Flush on page unload
    window.addEventListener('beforeunload', () => {
      this.flush(true); // Synchronous flush on unload
    });

    // Flush on visibility change (tab switching)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.flush();
      }
    });
  }

  trackEvent(eventData: FocusEventData): void {
    if (!this.config.enabled || this.isDestroyed) return;
    
    // Sample events based on sample rate
    if (Math.random() > this.config.sampleRate) return;

    const event = {
      ...eventData,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      url: window.location.href,
      userAgent: navigator.userAgent
    };

    this.events.push(event);

    // Flush if batch size reached
    if (this.events.length >= this.config.batchSize) {
      this.flush();
    }
  }

  trackFocusLoss(element: HTMLElement, cause: FocusEventData['cause'] = 'unknown', metadata?: Record<string, any>): void {
    this.trackEvent({
      type: 'focus_loss',
      element: this.getElementSelector(element),
      component: this.getComponentName(element),
      cause,
      metadata,
      stackTrace: this.captureStackTrace()
    });
  }

  trackFocusRestoration(element: HTMLElement, successful: boolean, metadata?: Record<string, any>): void {
    this.trackEvent({
      type: 'restoration',
      element: this.getElementSelector(element),
      component: this.getComponentName(element),
      cause: successful ? 'script' : 'unknown',
      metadata: { ...metadata, successful }
    });
  }

  trackError(error: Error, element?: HTMLElement): void {
    this.trackEvent({
      type: 'error',
      element: element ? this.getElementSelector(element) : 'unknown',
      component: element ? this.getComponentName(element) : undefined,
      cause: 'script',
      metadata: {
        errorMessage: error.message,
        errorName: error.name
      },
      stackTrace: error.stack
    });
  }

  private async flush(synchronous = false): Promise<void> {
    if (this.events.length === 0) return;

    const eventsToSend = [...this.events];
    this.events = [];

    const payload = {
      events: eventsToSend
    };

    try {
      if (synchronous) {
        // Use sendBeacon for synchronous sending on page unload
        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        navigator.sendBeacon(this.config.endpoint, blob);
      } else {
        // Use fetch for normal async sending
        await fetch(this.config.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });
      }
    } catch (error) {
      console.warn('Failed to send focus monitoring data:', error);
      
      // Re-add events to queue if sending failed (unless synchronous)
      if (!synchronous) {
        this.events.unshift(...eventsToSend);
      }
    }
  }

  private getElementSelector(element: HTMLElement): string {
    // Generate a unique selector for the element
    const parts: string[] = [];
    let current: Element | null = element;

    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();
      
      if (current.id) {
        selector += `#${current.id}`;
        parts.unshift(selector);
        break;
      }
      
      if (current.className) {
        const classes = current.className.split(' ').filter(Boolean);
        if (classes.length > 0) {
          selector += `.${classes.join('.')}`;
        }
      }
      
      // Add nth-child if needed for uniqueness
      const siblings = Array.from(current.parentElement?.children || []);
      const sameTagSiblings = siblings.filter(s => s.tagName === current!.tagName);
      if (sameTagSiblings.length > 1) {
        const index = sameTagSiblings.indexOf(current) + 1;
        selector += `:nth-child(${index})`;
      }
      
      parts.unshift(selector);
      current = current.parentElement;
    }

    return parts.join(' > ');
  }

  private getComponentName(element: HTMLElement): string | undefined {
    // Try to find React component name from element
    let current: Element | null = element;
    
    while (current) {
      // Check for data attributes that might indicate component name
      const componentName = current.getAttribute('data-component') ||
                           current.getAttribute('data-testid') ||
                           current.className.split(' ').find(cls => cls.includes('Component'));
      
      if (componentName) {
        return componentName;
      }
      
      current = current.parentElement;
    }
    
    return undefined;
  }

  private captureStackTrace(): string {
    try {
      throw new Error();
    } catch (error) {
      return (error as Error).stack || '';
    }
  }

  private generateSessionId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public API methods
  enable(): void {
    this.config.enabled = true;
    if (!this.flushTimer) {
      this.initialize();
    }
  }

  disable(): void {
    this.config.enabled = false;
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  setSampleRate(rate: number): void {
    this.config.sampleRate = Math.max(0, Math.min(1, rate));
  }

  getQueueSize(): number {
    return this.events.length;
  }

  async forceFlush(): Promise<void> {
    await this.flush();
  }

  destroy(): void {
    this.isDestroyed = true;
    this.disable();
    this.flush(true);
  }
}

// Global instance for easy access
let globalMonitor: FocusProductionMonitor | null = null;

export function initializeFocusMonitoring(config?: Parameters<typeof FocusProductionMonitor.prototype.constructor>[0]): FocusProductionMonitor {
  if (globalMonitor) {
    globalMonitor.destroy();
  }
  
  globalMonitor = new FocusProductionMonitor(config);
  return globalMonitor;
}

export function getFocusMonitor(): FocusProductionMonitor | null {
  return globalMonitor;
}

// Convenience functions for common tracking scenarios
export function trackFocusLoss(element: HTMLElement, cause?: FocusEventData['cause'], metadata?: Record<string, any>): void {
  globalMonitor?.trackFocusLoss(element, cause, metadata);
}

export function trackFocusRestoration(element: HTMLElement, successful: boolean, metadata?: Record<string, any>): void {
  globalMonitor?.trackFocusRestoration(element, successful, metadata);
}

export function trackFocusError(error: Error, element?: HTMLElement): void {
  globalMonitor?.trackError(error, element);
}

// React hook for component-level monitoring
export function useFocusMonitoring(componentName: string) {
  const monitor = getFocusMonitor();
  
  const trackComponentFocusLoss = (element: HTMLElement, cause?: FocusEventData['cause']) => {
    monitor?.trackEvent({
      type: 'focus_loss',
      element: monitor.getElementSelector(element),
      component: componentName,
      cause
    });
  };
  
  const trackComponentFocusRestoration = (element: HTMLElement, successful: boolean) => {
    monitor?.trackEvent({
      type: 'restoration',
      element: monitor.getElementSelector(element),
      component: componentName,
      cause: 'script',
      metadata: { successful }
    });
  };
  
  return {
    trackFocusLoss: trackComponentFocusLoss,
    trackFocusRestoration: trackComponentFocusRestoration,
    trackError: (error: Error, element?: HTMLElement) => monitor?.trackError(error, element)
  };
}