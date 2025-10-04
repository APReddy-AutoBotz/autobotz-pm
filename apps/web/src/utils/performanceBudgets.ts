/**
 * Performance Budget Configuration and Monitoring
 * Implements performance budgets: LCP ≤ 1.5s, TTI ≤ 2.0s, CLS < 0.02, JS ≤ 1.2MB
 */

export interface PerformanceBudget {
  lcp: number; // Largest Contentful Paint in ms
  tti: number; // Time to Interactive in ms
  cls: number; // Cumulative Layout Shift
  jsSize: number; // JavaScript bundle size in MB
  fcp: number; // First Contentful Paint in ms
  fid: number; // First Input Delay in ms
}

export const PERFORMANCE_BUDGETS: PerformanceBudget = {
  lcp: 1500, // 1.5s
  tti: 2000, // 2.0s
  cls: 0.02, // < 0.02
  jsSize: 1.2, // 1.2MB
  fcp: 1000, // 1.0s
  fid: 100, // 100ms
};

export interface PerformanceMetrics {
  lcp?: number;
  tti?: number;
  cls?: number;
  fcp?: number;
  fid?: number;
  jsSize?: number;
  timestamp: number;
  route: string;
  userAgent: string;
}

export class PerformanceBudgetMonitor {
  private metrics: PerformanceMetrics[] = [];
  private observer: PerformanceObserver | null = null;
  private budgetViolations: Array<{
    metric: keyof PerformanceBudget;
    actual: number;
    budget: number;
    timestamp: number;
    route: string;
  }> = [];

  constructor() {
    this.initializeObserver();
    this.measureJSBundleSize();
  }

  private initializeObserver(): void {
    if (typeof window === 'undefined' || !('PerformanceObserver' in window)) {
      return;
    }

    try {
      // Observe Web Vitals
      this.observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.processPerformanceEntry(entry);
        }
      });

      // Observe different entry types
      this.observer.observe({ entryTypes: ['largest-contentful-paint', 'first-input', 'layout-shift'] });
      
      // Measure TTI using a polyfill approach
      this.measureTTI();
    } catch (error) {
      console.warn('Performance monitoring not supported:', error);
    }
  }

  private processPerformanceEntry(entry: PerformanceEntry): void {
    const currentRoute = window.location.pathname;
    const timestamp = Date.now();

    switch (entry.entryType) {
      case 'largest-contentful-paint':
        this.recordMetric('lcp', entry.startTime, currentRoute, timestamp);
        break;
      case 'first-input':
        this.recordMetric('fid', (entry as PerformanceEventTiming).processingStart - entry.startTime, currentRoute, timestamp);
        break;
      case 'layout-shift':
        if (!(entry as LayoutShift).hadRecentInput) {
          this.recordMetric('cls', (entry as LayoutShift).value, currentRoute, timestamp);
        }
        break;
    }
  }

  private recordMetric(
    metric: keyof PerformanceBudget,
    value: number,
    route: string,
    timestamp: number
  ): void {
    const budget = PERFORMANCE_BUDGETS[metric];
    
    // Check for budget violation
    if (value > budget) {
      this.budgetViolations.push({
        metric,
        actual: value,
        budget,
        timestamp,
        route,
      });
      
      // Send alert for budget violation
      this.sendBudgetViolationAlert(metric, value, budget, route);
    }

    // Store metric
    const existingMetric = this.metrics.find(m => 
      m.route === route && Math.abs(m.timestamp - timestamp) < 1000
    );

    if (existingMetric) {
      existingMetric[metric] = value;
    } else {
      this.metrics.push({
        [metric]: value,
        timestamp,
        route,
        userAgent: navigator.userAgent,
      } as PerformanceMetrics);
    }
  }

  private measureTTI(): void {
    // Simple TTI measurement - when main thread is idle for 5s after FCP
    if ('requestIdleCallback' in window) {
      const startTime = performance.now();
      
      requestIdleCallback(() => {
        const tti = performance.now() - startTime;
        this.recordMetric('tti', tti, window.location.pathname, Date.now());
      }, { timeout: 5000 });
    }
  }

  private async measureJSBundleSize(): Promise<void> {
    try {
      // Estimate JS bundle size from loaded scripts
      const scripts = Array.from(document.querySelectorAll('script[src]'));
      let totalSize = 0;

      for (const script of scripts) {
        const src = (script as HTMLScriptElement).src;
        if (src && src.includes(window.location.origin)) {
          try {
            const response = await fetch(src, { method: 'HEAD' });
            const contentLength = response.headers.get('content-length');
            if (contentLength) {
              totalSize += parseInt(contentLength, 10);
            }
          } catch (error) {
            // Ignore individual script measurement errors
          }
        }
      }

      const sizeInMB = totalSize / (1024 * 1024);
      this.recordMetric('jsSize', sizeInMB, window.location.pathname, Date.now());
    } catch (error) {
      console.warn('Could not measure JS bundle size:', error);
    }
  }

  private sendBudgetViolationAlert(
    metric: keyof PerformanceBudget,
    actual: number,
    budget: number,
    route: string
  ): void {
    // Send to monitoring service
    if (typeof window !== 'undefined' && 'fetch' in window) {
      fetch('/api/monitoring/performance-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metric,
          actual,
          budget,
          route,
          timestamp: Date.now(),
          userAgent: navigator.userAgent,
        }),
      }).catch(() => {
        // Fail silently for monitoring
      });
    }

    // Console warning in development
    if (process.env.NODE_ENV === 'development') {
      console.warn(
        `Performance Budget Violation: ${metric} = ${actual.toFixed(2)} exceeds budget of ${budget} on route ${route}`
      );
    }
  }

  public getMetrics(): PerformanceMetrics[] {
    return [...this.metrics];
  }

  public getBudgetViolations(): typeof this.budgetViolations {
    return [...this.budgetViolations];
  }

  public getAverageMetrics(route?: string): Partial<PerformanceBudget> {
    const filteredMetrics = route 
      ? this.metrics.filter(m => m.route === route)
      : this.metrics;

    if (filteredMetrics.length === 0) return {};

    const averages: Partial<PerformanceBudget> = {};
    const keys: (keyof PerformanceBudget)[] = ['lcp', 'tti', 'cls', 'fcp', 'fid', 'jsSize'];

    for (const key of keys) {
      const values = filteredMetrics
        .map(m => m[key])
        .filter((v): v is number => typeof v === 'number');
      
      if (values.length > 0) {
        averages[key] = values.reduce((sum, val) => sum + val, 0) / values.length;
      }
    }

    return averages;
  }

  public destroy(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }
}

// Global performance monitor instance
export const performanceMonitor = new PerformanceBudgetMonitor();

// Export for cleanup
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    performanceMonitor.destroy();
  });
}