// Performance monitoring utilities for production
export interface PerformanceMetrics {
  paintTimes: {
    firstPaint?: number;
    firstContentfulPaint?: number;
    largestContentfulPaint?: number;
  };
  interactionTimes: {
    firstInputDelay?: number;
    timeToInteractive?: number;
  };
  layoutShift: {
    cumulativeLayoutShift?: number;
  };
  bundleMetrics: {
    jsSize: number;
    cssSize: number;
    totalSize: number;
  };
}

class PerformanceMonitor {
  private metrics: Partial<PerformanceMetrics> = {};
  private observers: PerformanceObserver[] = [];

  constructor() {
    if (typeof window !== 'undefined' && 'performance' in window) {
      this.initializeObservers();
      this.measurePaintTimes();
      this.measureBundleSize();
    }
  }

  private initializeObservers(): void {
    // Largest Contentful Paint
    if ('PerformanceObserver' in window) {
      try {
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1] as PerformanceEntry & { startTime: number };
          
          if (!this.metrics.paintTimes) this.metrics.paintTimes = {};
          this.metrics.paintTimes.largestContentfulPaint = lastEntry.startTime;
        });
        
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
        this.observers.push(lcpObserver);
      } catch (error) {
        console.warn('LCP observer not supported:', error);
      }

      // First Input Delay
      try {
        const fidObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach((entry: any) => {
            if (!this.metrics.interactionTimes) this.metrics.interactionTimes = {};
            this.metrics.interactionTimes.firstInputDelay = entry.processingStart - entry.startTime;
          });
        });
        
        fidObserver.observe({ entryTypes: ['first-input'] });
        this.observers.push(fidObserver);
      } catch (error) {
        console.warn('FID observer not supported:', error);
      }

      // Cumulative Layout Shift
      try {
        const clsObserver = new PerformanceObserver((list) => {
          let clsValue = 0;
          const entries = list.getEntries();
          
          entries.forEach((entry: any) => {
            if (!entry.hadRecentInput) {
              clsValue += entry.value;
            }
          });
          
          if (!this.metrics.layoutShift) this.metrics.layoutShift = {};
          this.metrics.layoutShift.cumulativeLayoutShift = clsValue;
        });
        
        clsObserver.observe({ entryTypes: ['layout-shift'] });
        this.observers.push(clsObserver);
      } catch (error) {
        console.warn('CLS observer not supported:', error);
      }
    }
  }

  private measurePaintTimes(): void {
    if ('performance' in window && 'getEntriesByType' in performance) {
      // First Paint and First Contentful Paint
      const paintEntries = performance.getEntriesByType('paint');
      
      if (!this.metrics.paintTimes) this.metrics.paintTimes = {};
      
      paintEntries.forEach((entry) => {
        if (entry.name === 'first-paint') {
          this.metrics.paintTimes!.firstPaint = entry.startTime;
        } else if (entry.name === 'first-contentful-paint') {
          this.metrics.paintTimes!.firstContentfulPaint = entry.startTime;
        }
      });

      // Time to Interactive (approximation)
      if ('domContentLoadedEventEnd' in performance.timing) {
        const timing = performance.timing;
        const tti = timing.domContentLoadedEventEnd - timing.navigationStart;
        
        if (!this.metrics.interactionTimes) this.metrics.interactionTimes = {};
        this.metrics.interactionTimes.timeToInteractive = tti;
      }
    }
  }

  private measureBundleSize(): void {
    if ('performance' in window && 'getEntriesByType' in performance) {
      const resourceEntries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      
      let jsSize = 0;
      let cssSize = 0;
      let totalSize = 0;
      
      resourceEntries.forEach((entry) => {
        const size = entry.transferSize || entry.encodedBodySize || 0;
        totalSize += size;
        
        if (entry.name.includes('.js')) {
          jsSize += size;
        } else if (entry.name.includes('.css')) {
          cssSize += size;
        }
      });
      
      this.metrics.bundleMetrics = { jsSize, cssSize, totalSize };
    }
  }

  public getMetrics(): Partial<PerformanceMetrics> {
    return { ...this.metrics };
  }

  public reportMetrics(): void {
    const metrics = this.getMetrics();
    
    console.group('🚀 Performance Metrics');
    
    if (metrics.paintTimes) {
      console.group('🎨 Paint Times');
      if (metrics.paintTimes.firstPaint) {
        console.log(`First Paint: ${metrics.paintTimes.firstPaint.toFixed(2)}ms`);
      }
      if (metrics.paintTimes.firstContentfulPaint) {
        console.log(`First Contentful Paint: ${metrics.paintTimes.firstContentfulPaint.toFixed(2)}ms`);
      }
      if (metrics.paintTimes.largestContentfulPaint) {
        console.log(`Largest Contentful Paint: ${metrics.paintTimes.largestContentfulPaint.toFixed(2)}ms`);
      }
      console.groupEnd();
    }
    
    if (metrics.interactionTimes) {
      console.group('⚡ Interaction Times');
      if (metrics.interactionTimes.firstInputDelay) {
        console.log(`First Input Delay: ${metrics.interactionTimes.firstInputDelay.toFixed(2)}ms`);
      }
      if (metrics.interactionTimes.timeToInteractive) {
        console.log(`Time to Interactive: ${metrics.interactionTimes.timeToInteractive.toFixed(2)}ms`);
      }
      console.groupEnd();
    }
    
    if (metrics.layoutShift?.cumulativeLayoutShift !== undefined) {
      console.log(`📐 Cumulative Layout Shift: ${metrics.layoutShift.cumulativeLayoutShift.toFixed(4)}`);
    }
    
    if (metrics.bundleMetrics) {
      console.group('📦 Bundle Metrics');
      console.log(`JS Size: ${this.formatBytes(metrics.bundleMetrics.jsSize)}`);
      console.log(`CSS Size: ${this.formatBytes(metrics.bundleMetrics.cssSize)}`);
      console.log(`Total Size: ${this.formatBytes(metrics.bundleMetrics.totalSize)}`);
      console.groupEnd();
    }
    
    console.groupEnd();
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  public sendMetricsToAnalytics(): void {
    // In a real application, send metrics to your analytics service
    const metrics = this.getMetrics();
    
    // Example: Send to Google Analytics 4
    if (typeof gtag !== 'undefined') {
      if (metrics.paintTimes?.firstContentfulPaint) {
        gtag('event', 'timing_complete', {
          name: 'first_contentful_paint',
          value: Math.round(metrics.paintTimes.firstContentfulPaint)
        });
      }
      
      if (metrics.paintTimes?.largestContentfulPaint) {
        gtag('event', 'timing_complete', {
          name: 'largest_contentful_paint',
          value: Math.round(metrics.paintTimes.largestContentfulPaint)
        });
      }
      
      if (metrics.interactionTimes?.firstInputDelay) {
        gtag('event', 'timing_complete', {
          name: 'first_input_delay',
          value: Math.round(metrics.interactionTimes.firstInputDelay)
        });
      }
      
      if (metrics.layoutShift?.cumulativeLayoutShift !== undefined) {
        gtag('event', 'timing_complete', {
          name: 'cumulative_layout_shift',
          value: Math.round(metrics.layoutShift.cumulativeLayoutShift * 1000) / 1000
        });
      }
    }
    
    // Example: Send to custom analytics endpoint
    if (process.env.NODE_ENV === 'production') {
      fetch('/api/analytics/performance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metrics,
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          url: window.location.href
        })
      }).catch(error => {
        console.warn('Failed to send performance metrics:', error);
      });
    }
  }

  public cleanup(): void {
    this.observers.forEach(observer => observer.disconnect());
    this.observers = [];
  }
}

// Singleton instance
let performanceMonitor: PerformanceMonitor | null = null;

export function initializePerformanceMonitoring(): PerformanceMonitor {
  if (!performanceMonitor) {
    performanceMonitor = new PerformanceMonitor();
    
    // Report metrics after page load
    if (typeof window !== 'undefined') {
      window.addEventListener('load', () => {
        setTimeout(() => {
          performanceMonitor?.reportMetrics();
          performanceMonitor?.sendMetricsToAnalytics();
        }, 1000);
      });
    }
  }
  
  return performanceMonitor;
}

export function getPerformanceMetrics(): Partial<PerformanceMetrics> {
  return performanceMonitor?.getMetrics() || {};
}

// React hook for performance monitoring
import { useEffect, useState } from 'react';

export function usePerformanceMetrics(): Partial<PerformanceMetrics> {
  const [metrics, setMetrics] = useState<Partial<PerformanceMetrics>>({});
  
  useEffect(() => {
    const monitor = initializePerformanceMonitoring();
    
    // Update metrics periodically
    const interval = setInterval(() => {
      setMetrics(monitor.getMetrics());
    }, 1000);
    
    return () => {
      clearInterval(interval);
      monitor.cleanup();
    };
  }, []);
  
  return metrics;
}

// Utility for measuring component render performance
export function measureComponentPerformance<T extends any[]>(
  componentName: string,
  fn: (...args: T) => any
) {
  return (...args: T) => {
    const start = performance.now();
    const result = fn(...args);
    const end = performance.now();
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔍 ${componentName} render time: ${(end - start).toFixed(2)}ms`);
    }
    
    return result;
  };
}

// Prefers-reduced-motion detection
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Memory usage monitoring (Chrome only)
export function getMemoryUsage(): { used: number; total: number } | null {
  if (typeof window !== 'undefined' && 'memory' in performance) {
    const memory = (performance as any).memory;
    return {
      used: memory.usedJSHeapSize,
      total: memory.totalJSHeapSize
    };
  }
  return null;
}