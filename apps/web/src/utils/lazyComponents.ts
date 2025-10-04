/**
 * Route-level code splitting with lazy loading for heavy components
 * Implements dynamic imports with loading states and error boundaries
 */

import { lazy, ComponentType, LazyExoticComponent } from 'react';

export interface LazyComponentOptions {
  fallback?: ComponentType;
  errorBoundary?: ComponentType<{ error: Error; retry: () => void }>;
  preload?: boolean;
  timeout?: number;
}

export interface LazyLoadResult<T = any> {
  component: LazyExoticComponent<T>;
  preload: () => Promise<void>;
  isLoaded: () => boolean;
}

class LazyComponentManager {
  private loadedComponents = new Set<string>();
  private preloadPromises = new Map<string, Promise<any>>();

  /**
   * Create a lazy-loaded component with enhanced features
   */
  createLazyComponent<T = any>(
    importFn: () => Promise<{ default: ComponentType<T> }>,
    options: LazyComponentOptions = {}
  ): LazyLoadResult<T> {
    const componentKey = importFn.toString();
    
    // Enhanced import function with timeout and error handling
    const enhancedImport = async () => {
      const timeoutPromise = options.timeout 
        ? new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Component load timeout')), options.timeout)
          )
        : null;

      try {
        const result = timeoutPromise 
          ? await Promise.race([importFn(), timeoutPromise])
          : await importFn();
        
        this.loadedComponents.add(componentKey);
        return result;
      } catch (error) {
        console.error('Failed to load component:', error);
        throw error;
      }
    };

    const component = lazy(enhancedImport);

    const preload = async () => {
      if (!this.preloadPromises.has(componentKey)) {
        this.preloadPromises.set(componentKey, enhancedImport());
      }
      return this.preloadPromises.get(componentKey)!;
    };

    const isLoaded = () => this.loadedComponents.has(componentKey);

    // Auto-preload if requested
    if (options.preload) {
      preload();
    }

    return { component, preload, isLoaded };
  }

  /**
   * Preload components based on route patterns
   */
  preloadRouteComponents(currentRoute: string): void {
    const preloadMap: Record<string, string[]> = {
      '/': ['dashboard', 'projects'],
      '/projects': ['board', 'tasks'],
      '/documents': ['document-editor', 'templates'],
      '/flows': ['flow-studio', 'process-diagram'],
    };

    const componentsToPreload = preloadMap[currentRoute] || [];
    componentsToPreload.forEach(componentName => {
      this.preloadComponentByName(componentName);
    });
  }

  private preloadComponentByName(componentName: string): void {
    // This would be called with actual component preload functions
    // Implementation depends on specific component structure
  }

  /**
   * Get loading statistics
   */
  getLoadingStats(): {
    totalComponents: number;
    loadedComponents: number;
    loadingPercentage: number;
  } {
    const totalComponents = this.preloadPromises.size;
    const loadedComponents = this.loadedComponents.size;
    
    return {
      totalComponents,
      loadedComponents,
      loadingPercentage: totalComponents > 0 ? (loadedComponents / totalComponents) * 100 : 0,
    };
  }
}

export const lazyComponentManager = new LazyComponentManager();

// Heavy component lazy loaders
export const LazyComponents = {
  // Document Studio - Heavy editor components
  DocumentStudio: lazyComponentManager.createLazyComponent(
    () => import('../pages/DocumentStudioPage'),
    { timeout: 10000, preload: false }
  ),

  // Flow Studio - Heavy diagram components
  FlowStudio: lazyComponentManager.createLazyComponent(
    () => import('../pages/FlowStudioPage'),
    { timeout: 10000, preload: false }
  ),

  // Analytics - Heavy chart components
  Analytics: lazyComponentManager.createLazyComponent(
    () => import('../pages/AnalyticsPage'),
    { timeout: 8000, preload: false }
  ),

  // Templates - Heavy form builder
  Templates: lazyComponentManager.createLazyComponent(
    () => import('../pages/TemplatesPage'),
    { timeout: 8000, preload: false }
  ),

  // Admin - Heavy data tables
  Admin: lazyComponentManager.createLazyComponent(
    () => import('../pages/AdminPage'),
    { timeout: 8000, preload: false }
  ),

  // Reports - Heavy visualization
  Reports: lazyComponentManager.createLazyComponent(
    () => import('../pages/ReportsPage'),
    { timeout: 8000, preload: false }
  ),

  // Import/Export - Heavy processing
  ImportExport: lazyComponentManager.createLazyComponent(
    () => import('../pages/ImportExportPage'),
    { timeout: 8000, preload: false }
  ),

  // Monitoring - Heavy dashboards
  Monitoring: lazyComponentManager.createLazyComponent(
    () => import('../pages/MonitoringPage'),
    { timeout: 8000, preload: false }
  ),

  // Role-specific dashboards
  PMDashboard: lazyComponentManager.createLazyComponent(
    () => import('../pages/PMDashboardPage'),
    { timeout: 6000, preload: true }
  ),

  BADashboard: lazyComponentManager.createLazyComponent(
    () => import('../pages/BADashboardPage'),
    { timeout: 6000, preload: false }
  ),

  ProcessAnalystDashboard: lazyComponentManager.createLazyComponent(
    () => import('../pages/ProcessAnalystDashboardPage'),
    { timeout: 6000, preload: false }
  ),

  SolutionArchitectDashboard: lazyComponentManager.createLazyComponent(
    () => import('../pages/SolutionArchitectDashboardPage'),
    { timeout: 6000, preload: false }
  ),

  // Heavy UI components
  KanbanBoard: lazyComponentManager.createLazyComponent(
    () => import('../../packages/ui/src/components/KanbanBoard'),
    { timeout: 5000, preload: true }
  ),

  DocumentEditor: lazyComponentManager.createLazyComponent(
    () => import('../../packages/ui/src/components/DocumentEditor'),
    { timeout: 8000, preload: false }
  ),

  ProcessFlowDiagram: lazyComponentManager.createLazyComponent(
    () => import('../../packages/ui/src/components/ProcessFlowDiagram'),
    { timeout: 8000, preload: false }
  ),

  TemplateBuilder: lazyComponentManager.createLazyComponent(
    () => import('../../packages/ui/src/components/TemplateBuilder'),
    { timeout: 8000, preload: false }
  ),
};

/**
 * Route-based preloading hook
 */
export function useRoutePreloading(currentRoute: string): void {
  React.useEffect(() => {
    // Preload components for current route
    lazyComponentManager.preloadRouteComponents(currentRoute);

    // Preload likely next routes based on user behavior patterns
    const nextRoutePreloadMap: Record<string, string[]> = {
      '/projects': ['/board', '/documents'],
      '/board': ['/documents', '/flows'],
      '/documents': ['/flows', '/templates'],
    };

    const nextRoutes = nextRoutePreloadMap[currentRoute] || [];
    nextRoutes.forEach(route => {
      lazyComponentManager.preloadRouteComponents(route);
    });
  }, [currentRoute]);
}

// Performance monitoring integration
if (typeof window !== 'undefined') {
  // Track lazy loading performance
  const originalLazy = React.lazy;
  React.lazy = function<T extends ComponentType<any>>(factory: () => Promise<{ default: T }>) {
    const startTime = performance.now();
    
    const enhancedFactory = async () => {
      const result = await factory();
      const loadTime = performance.now() - startTime;
      
      // Report lazy loading performance
      if ('fetch' in window) {
        fetch('/api/monitoring/lazy-load-performance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loadTime,
            route: window.location.pathname,
            timestamp: Date.now(),
          }),
        }).catch(() => {
          // Fail silently
        });
      }
      
      return result;
    };
    
    return originalLazy(enhancedFactory);
  };
}