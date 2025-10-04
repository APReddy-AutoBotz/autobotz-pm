import { lazy } from 'react';

// Lazy load page components for better performance with chunk names
export const LazyHomePage = lazy(
  () => import(/* webpackChunkName: "page-home" */ '../pages/HomePage')
);

export const LazyProjectsPage = lazy(
  () => import(/* webpackChunkName: "page-projects" */ '../pages/ProjectsPage')
);

export const LazyBoardPage = lazy(
  () => import(/* webpackChunkName: "page-board" */ '../pages/BoardPage')
);

export const LazyReportsPage = lazy(
  () => import(/* webpackChunkName: "page-reports" */ '../pages/ReportsPage')
);

export const LazyAdminPage = lazy(
  () => import(/* webpackChunkName: "page-admin" */ '../pages/AdminPage')
);

export const LazyDocumentStudioPage = lazy(
  () => import(/* webpackChunkName: "page-docs" */ '../pages/DocumentStudioPage')
);

export const LazyTemplatesPage = lazy(
  () => import(/* webpackChunkName: "page-templates" */ '../pages/TemplatesPage')
);

export const LazyAnalyticsPage = lazy(
  () => import(/* webpackChunkName: "page-analytics" */ '../pages/AnalyticsPage')
);

export const LazyFlowsPage = lazy(
  () => import(/* webpackChunkName: "page-flows" */ '../pages/FlowsPage')
);

// Auth pages (smaller, can be preloaded)
export const LazyLoginPage = lazy(
  () => import(/* webpackChunkName: "auth-login" */ '../pages/LoginPage')
);

export const LazyRegisterPage = lazy(
  () => import(/* webpackChunkName: "auth-register" */ '../pages/RegisterPage')
);

export const LazyForgotPasswordPage = lazy(
  () => import(/* webpackChunkName: "auth-forgot" */ '../pages/ForgotPasswordPage')
);

// Heavy UI components that should be lazy loaded
export const LazyKanbanBoard = lazy(
  () => import('@autobotz-pm/ui').then(m => ({ default: m.KanbanBoard }))
);

export const LazyDocumentEditor = lazy(
  () => import('@autobotz-pm/ui').then(m => ({ default: m.DocumentEditor }))
);

export const LazyProcessFlowDiagram = lazy(
  () => import('@autobotz-pm/ui').then(m => ({ default: m.ProcessFlowDiagram }))
);

export const LazyTemplateBuilder = lazy(
  () => import('@autobotz-pm/ui').then(m => ({ default: m.TemplateBuilder }))
);

export const LazyAIInsightPanel = lazy(
  () => import('@autobotz-pm/ui').then(m => ({ default: m.AIInsightPanel }))
);

// Specialized components for specific features
export const LazyTaskDrawer = lazy(
  () => import('@autobotz-pm/ui').then(m => ({ default: m.TaskDrawer }))
);

export const LazyFilterPanel = lazy(
  () => import('../components/FilterPanel')
);

export const LazySavedViewsManager = lazy(
  () => import('../components/SavedViewsManager')
);

export const LazyImportWizard = lazy(
  () => import('../components/ImportWizard')
);

// Preload critical routes function
export const preloadCriticalRoutes = () => {
  // Preload the most commonly accessed routes
  const criticalImports = [
    import(/* webpackChunkName: "page-home" */ '@/pages/HomePage'),
    import(/* webpackChunkName: "page-projects" */ '@/pages/ProjectsPage'),
    import(/* webpackChunkName: "auth-login" */ '@/pages/LoginPage'),
  ];
  
  // Don't await these - let them load in background
  criticalImports.forEach(importPromise => {
    importPromise.catch(error => {
      console.warn('Failed to preload critical route:', error);
    });
  });
};

// Preload routes based on user behavior
export const preloadRouteOnHover = (routeName: string) => {
  const routeImports: Record<string, () => Promise<any>> = {
    'reports': () => import(/* webpackChunkName: "page-reports" */ '@/pages/ReportsPage'),
    'admin': () => import(/* webpackChunkName: "page-admin" */ '@/pages/AdminPage'),
    'docs': () => import(/* webpackChunkName: "page-docs" */ '@/pages/DocumentStudioPage'),
    'templates': () => import(/* webpackChunkName: "page-templates" */ '@/pages/TemplatesPage'),
    'analytics': () => import(/* webpackChunkName: "page-analytics" */ '@/pages/AnalyticsPage'),
    'flows': () => import(/* webpackChunkName: "page-flows" */ '@/pages/FlowsPage'),
    'board': () => import(/* webpackChunkName: "page-board" */ '@/pages/BoardPage'),
  };
  
  const importFn = routeImports[routeName];
  if (importFn) {
    importFn().catch(error => {
      console.warn(`Failed to preload route ${routeName}:`, error);
    });
  }
};

// Initialize performance optimizations
export const initializeRouteOptimizations = () => {
  // Preload critical routes after initial load
  if (typeof window !== 'undefined') {
    window.addEventListener('load', () => {
      // Wait a bit to not interfere with initial page load
      setTimeout(preloadCriticalRoutes, 2000);
    });
    
    // Preload routes on navigation hover
    document.addEventListener('mouseover', (event) => {
      const target = event.target as HTMLElement;
      const link = target.closest('a[href]') as HTMLAnchorElement;
      
      if (link && link.href.includes('/app/')) {
        const routeName = link.href.split('/app/')[1]?.split('/')[0];
        if (routeName) {
          preloadRouteOnHover(routeName);
        }
      }
    });
  }
};

// Route-based code splitting configuration
export const routeChunkConfig = {
  // Core app routes (preloaded)
  core: ['home', 'projects', 'auth-login'],
  
  // Feature routes (lazy loaded)
  features: ['reports', 'admin', 'docs', 'templates', 'analytics', 'flows', 'board'],
  
  // Heavy UI components (lazy loaded)
  components: ['ui-kanban', 'ui-editor', 'ui-flow', 'ui-template', 'ui-ai'],
  
  // Utility components (lazy loaded)
  utilities: ['component-filter', 'component-views', 'component-import']
};

// Performance monitoring for lazy loading
export const trackLazyLoadPerformance = (chunkName: string, loadTime: number) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📦 Lazy loaded ${chunkName} in ${loadTime.toFixed(2)}ms`);
  }
  
  // Send to analytics in production
  if (process.env.NODE_ENV === 'production' && typeof gtag !== 'undefined') {
    gtag('event', 'lazy_load_performance', {
      chunk_name: chunkName,
      load_time: Math.round(loadTime),
      custom_parameter: 'route_performance'
    });
  }
};