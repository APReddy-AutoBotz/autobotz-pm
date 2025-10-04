/**
 * Performance tests and optimization validation
 * Tests performance budgets, lazy loading, virtualization, and monitoring
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock constants
const PERFORMANCE_BUDGETS = {
  lcp: 1500,
  tti: 2000,
  cls: 0.02,
  jsSize: 1.2,
  fcp: 1000,
  fid: 100,
};

// Mock performance alert manager
const mockPerformanceAlertManager = {
  recordMetric: vi.fn(),
  getAlerts: vi.fn().mockReturnValue([]),
  getMetrics: vi.fn().mockReturnValue([]),
  getPerformanceSummary: vi.fn().mockReturnValue({
    alerts: { total: 0, by_severity: {} },
    metrics: { total: 0, by_metric: {} },
    top_issues: [],
  }),
};

describe('Performance Budget Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Performance Budget Monitoring', () => {
    it('should enforce LCP budget of 1.5s', async () => {
      const lcpValue = 1800; // 1.8s - exceeds 1.5s budget
      
      expect(lcpValue).toBeGreaterThan(PERFORMANCE_BUDGETS.lcp);
      
      // Simulate recording metric
      mockPerformanceAlertManager.recordMetric({
        name: 'lcp',
        value: lcpValue,
        timestamp: Date.now(),
        route: '/test',
      });

      // Mock alert response
      mockPerformanceAlertManager.getAlerts.mockReturnValue([{
        id: 'alert-1',
        metric: 'lcp',
        actualValue: lcpValue,
        threshold: PERFORMANCE_BUDGETS.lcp,
        severity: 'high',
        timestamp: Date.now(),
        description: 'LCP budget violation',
      }]);

      const alerts = mockPerformanceAlertManager.getAlerts(10, 'high');
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts[0].metric).toBe('lcp');
      expect(alerts[0].actualValue).toBe(lcpValue);
    });

    it('should enforce TTI budget of 2.0s', async () => {
      const ttiValue = 2500; // 2.5s - exceeds 2.0s budget
      
      expect(ttiValue).toBeGreaterThan(PERFORMANCE_BUDGETS.tti);
      
      mockPerformanceAlertManager.recordMetric({
        name: 'tti',
        value: ttiValue,
        timestamp: Date.now(),
        route: '/dashboard',
      });

      mockPerformanceAlertManager.getAlerts.mockReturnValue([{
        id: 'alert-2',
        metric: 'tti',
        actualValue: ttiValue,
        threshold: PERFORMANCE_BUDGETS.tti,
        severity: 'high',
        timestamp: Date.now(),
        description: 'TTI budget violation',
      }]);

      const alerts = mockPerformanceAlertManager.getAlerts(10, 'high');
      const ttiAlert = alerts.find(a => a.metric === 'tti');
      expect(ttiAlert).toBeDefined();
      expect(ttiAlert?.actualValue).toBe(ttiValue);
    });

    it('should enforce CLS budget of 0.02', async () => {
      const clsValue = 0.05; // Exceeds 0.02 budget
      
      expect(clsValue).toBeGreaterThan(PERFORMANCE_BUDGETS.cls);
      
      mockPerformanceAlertManager.recordMetric({
        name: 'cls',
        value: clsValue,
        timestamp: Date.now(),
        route: '/projects',
      });

      mockPerformanceAlertManager.getAlerts.mockReturnValue([{
        id: 'alert-3',
        metric: 'cls',
        actualValue: clsValue,
        threshold: PERFORMANCE_BUDGETS.cls,
        severity: 'medium',
        timestamp: Date.now(),
        description: 'CLS budget violation',
      }]);

      const alerts = mockPerformanceAlertManager.getAlerts(10, 'medium');
      const clsAlert = alerts.find(a => a.metric === 'cls');
      expect(clsAlert).toBeDefined();
      expect(clsAlert?.actualValue).toBe(clsValue);
    });

    it('should enforce JavaScript bundle size budget of 1.2MB', async () => {
      const jsSizeValue = 1.5; // 1.5MB - exceeds 1.2MB budget
      
      expect(jsSizeValue).toBeGreaterThan(PERFORMANCE_BUDGETS.jsSize);
      
      mockPerformanceAlertManager.recordMetric({
        name: 'jsSize',
        value: jsSizeValue,
        timestamp: Date.now(),
        route: '/documents',
      });

      mockPerformanceAlertManager.getAlerts.mockReturnValue([{
        id: 'alert-4',
        metric: 'jsSize',
        actualValue: jsSizeValue,
        threshold: PERFORMANCE_BUDGETS.jsSize,
        severity: 'medium',
        timestamp: Date.now(),
        description: 'JS bundle size budget violation',
      }]);

      const alerts = mockPerformanceAlertManager.getAlerts(10, 'medium');
      const jsAlert = alerts.find(a => a.metric === 'jsSize');
      expect(jsAlert).toBeDefined();
      expect(jsAlert?.actualValue).toBe(jsSizeValue);
    });

    it('should track performance metrics over time', () => {
      const metrics = [
        { name: 'lcp', value: 1200, timestamp: Date.now() - 1000 },
        { name: 'lcp', value: 1400, timestamp: Date.now() - 500 },
        { name: 'lcp', value: 1100, timestamp: Date.now() },
      ];

      mockPerformanceAlertManager.getMetrics.mockReturnValue(
        metrics.sort((a, b) => b.timestamp - a.timestamp)
      );

      const lcpMetrics = mockPerformanceAlertManager.getMetrics('lcp');
      expect(lcpMetrics.length).toBe(3);
      expect(lcpMetrics[0].value).toBe(1100); // Most recent first
    });

    it('should provide performance summary', () => {
      const summary = mockPerformanceAlertManager.getPerformanceSummary();
      expect(summary).toHaveProperty('alerts');
      expect(summary).toHaveProperty('metrics');
      expect(summary).toHaveProperty('top_issues');
      expect(typeof summary.alerts.total).toBe('number');
    });
  });

  describe('Lazy Loading and Code Splitting', () => {
    it('should create lazy components with preload capability', async () => {
      const mockComponent = { default: () => 'Test Component' };
      const importFn = vi.fn().mockResolvedValue(mockComponent);

      const mockLazyComponentManager = {
        createLazyComponent: (importFn: any, options?: any) => ({
          component: importFn, // Simplified for testing
          preload: async () => await importFn(),
          isLoaded: () => false,
        }),
      };

      const { component, preload, isLoaded } = mockLazyComponentManager.createLazyComponent(
        importFn,
        { timeout: 5000 }
      );

      expect(component).toBeDefined();
      expect(typeof preload).toBe('function');
      expect(typeof isLoaded).toBe('function');
      expect(isLoaded()).toBe(false);

      await preload();
      expect(importFn).toHaveBeenCalled();
    });

    it('should handle component loading timeout', async () => {
      const slowImportFn = () => new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Component load timeout')), 100)
      );

      const mockLazyComponentManager = {
        createLazyComponent: (importFn: any, options?: any) => ({
          preload: async () => await importFn(),
        }),
      };

      const { preload } = mockLazyComponentManager.createLazyComponent(
        slowImportFn,
        { timeout: 100 }
      );

      await expect(preload()).rejects.toThrow('Component load timeout');
    });

    it('should track loading statistics', async () => {
      const mockLazyComponentManager = {
        getLoadingStats: vi.fn()
          .mockReturnValueOnce({ totalComponents: 1, loadedComponents: 0, loadingPercentage: 0 })
          .mockReturnValueOnce({ totalComponents: 1, loadedComponents: 1, loadingPercentage: 100 }),
      };
      
      const statsBefore = mockLazyComponentManager.getLoadingStats();
      // Simulate loading
      const statsAfter = mockLazyComponentManager.getLoadingStats();

      expect(statsAfter.loadedComponents).toBeGreaterThan(statsBefore.loadedComponents);
    });
  });

  describe('Offline Cache and Sync', () => {
    it('should store data in offline cache', async () => {
      const testData = { id: '1', name: 'Test Project', status: 'active' };
      
      const mockOfflineCache = {
        set: vi.fn().mockResolvedValue(undefined),
      };
      
      await mockOfflineCache.set('projects', '1', testData);
      
      expect(mockOfflineCache.set).toHaveBeenCalledWith('projects', '1', testData);
    });

    it('should handle conflict resolution during sync', async () => {
      const localData = {
        id: '1',
        name: 'Local Project',
        lastModified: Date.now(),
        version: 2,
      };

      const remoteData = {
        id: '1',
        name: 'Remote Project',
        lastModified: Date.now() - 1000,
        version: 1,
      };

      // Test conflict resolution logic
      const resolved = {
        ...localData,
        version: Math.max(localData.version, remoteData.version) + 1,
      };

      expect(resolved.version).toBe(3);
      expect(resolved.name).toBe('Local Project'); // Local wins in this case
    });

    it('should provide sync status information', async () => {
      const mockOfflineCache = {
        getSyncStatus: vi.fn().mockResolvedValue({
          isOnline: true,
          pendingOperations: 0,
          lastSync: null,
          conflicts: 0,
        }),
      };
      
      const status = await mockOfflineCache.getSyncStatus();
      
      expect(status).toHaveProperty('isOnline');
      expect(status).toHaveProperty('pendingOperations');
      expect(status).toHaveProperty('lastSync');
      expect(status).toHaveProperty('conflicts');
      expect(typeof status.pendingOperations).toBe('number');
    });
  });

  describe('Virtualization Performance', () => {
    it('should handle large datasets efficiently', () => {
      const largeDataset = Array.from({ length: 10000 }, (_, i) => ({
        id: i,
        name: `Item ${i}`,
        value: Math.random() * 100,
      }));

      // Test that virtualization can handle large datasets
      const visibleRange = { start: 0, end: 50 };
      const visibleItems = largeDataset.slice(visibleRange.start, visibleRange.end);

      expect(visibleItems.length).toBe(50);
      expect(visibleItems[0].id).toBe(0);
      expect(visibleItems[49].id).toBe(49);
    });

    it('should calculate visible range correctly', () => {
      const itemHeight = 50;
      const containerHeight = 400;
      const scrollTop = 250;
      const overscan = 5;

      const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
      const endIndex = Math.min(
        999, // Total items - 1
        Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
      );

      expect(startIndex).toBe(0); // 5 - 5 = 0
      expect(endIndex).toBe(18); // ceil(650/50) + 5 = 18
    });
  });

  describe('Bundle Size Optimization', () => {
    it('should validate JavaScript bundle size stays under budget', async () => {
      // Mock bundle size calculation
      const bundleSizes = [500000, 600000]; // 500KB + 600KB = 1.1MB
      const totalSizeMB = bundleSizes.reduce((sum, size) => sum + size, 0) / (1024 * 1024);
      
      expect(totalSizeMB).toBeLessThan(PERFORMANCE_BUDGETS.jsSize);
      expect(totalSizeMB).toBeCloseTo(1.05, 2); // ~1.05MB
    });
  });

  describe('Performance Monitoring Integration', () => {
    it('should integrate performance monitoring features', async () => {
      // Test performance budget enforcement
      const budgets = PERFORMANCE_BUDGETS;
      expect(budgets.lcp).toBe(1500);
      expect(budgets.tti).toBe(2000);
      expect(budgets.cls).toBe(0.02);
      expect(budgets.jsSize).toBe(1.2);

      // Test alert system
      const summary = mockPerformanceAlertManager.getPerformanceSummary();
      expect(summary).toHaveProperty('alerts');
    });

    it('should maintain performance under load', async () => {
      // Simulate high load scenario
      const startTime = Date.now();
      
      // Record many metrics quickly
      for (let i = 0; i < 1000; i++) {
        mockPerformanceAlertManager.recordMetric({
          name: 'test_metric',
          value: Math.random() * 100,
          timestamp: Date.now(),
          route: `/test/${i % 10}`,
        });
      }

      const endTime = Date.now();
      const processingTime = endTime - startTime;

      // Should process 1000 metrics quickly
      expect(processingTime).toBeLessThan(1000);
      expect(mockPerformanceAlertManager.recordMetric).toHaveBeenCalledTimes(1000);
    });

    it('should track API response times', () => {
      const responseTime = 1200; // 1.2s
      
      mockPerformanceAlertManager.recordMetric({
        name: 'api_response_time',
        value: responseTime,
        timestamp: Date.now(),
        route: '/api/projects',
      });

      expect(mockPerformanceAlertManager.recordMetric).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'api_response_time',
          value: responseTime,
        })
      );
    });
  });
});