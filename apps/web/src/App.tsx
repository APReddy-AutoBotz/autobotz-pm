import { type FC, useEffect, useState, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DemoModeProvider, DemoBanner } from './components/demo/DemoModeProvider';
import { AccessibilityProvider } from './components/accessibility/AccessibilityProvider';
import { Layout } from './components/Layout';
import { registerServiceWorker, setupNetworkMonitoring, setupPWAInstallPrompt } from './utils/serviceWorker';
import { canShowInstallPrompt } from './pwa/install-banner';
import { initializeOfflineStorage } from './utils/offlineStorage';
import { initializePushNotifications } from './utils/pushNotifications';
import { initializePerformanceMonitoring, prefersReducedMotion } from './utils/performanceMonitor';
import { initializeRouteOptimizations } from './routes/lazy';
import ErrorBoundary from './components/ErrorBoundary';
import { LazyErrorBoundary } from './components/LazyErrorBoundary';
import { ThemeProvider } from '@autobotz-pm/ui';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import i18n from './i18n';
import './styles/accessibility.css';

// Lazy load components for better performance and code splitting
// Core pages (loaded immediately)
const HomePage = lazy(() => import('./pages/HomePage').then(module => ({ default: module.HomePage })));
const Landing = lazy(() => import('./pages/Landing').then(module => ({ default: module.Landing })));
const LoginPage = lazy(() => import('./pages/LoginPage').then(module => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then(module => ({ default: module.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage').then(module => ({ default: module.ForgotPasswordPage })));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then(module => ({ default: module.ProjectsPage })));

// Heavy pages (loaded on demand)
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage').then(module => ({ default: module.ProjectDetailPage })));
const BoardPage = lazy(() => import('./pages/BoardPage').then(module => ({ default: module.BoardPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then(module => ({ default: module.ReportsPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then(module => ({ default: module.AdminPage })));
const ImportExportPage = lazy(() => import('./pages/ImportExportPage').then(module => ({ default: module.ImportExportPage })));
const DocumentStudioPage = lazy(() => import('./pages/DocumentStudioPage').then(module => ({ default: module.DocumentStudioPage })));
const TemplatesPage = lazy(() => import('./pages/TemplatesPage').then(module => ({ default: module.TemplatesPage })));
const FlowsPage = lazy(() => import('./pages/FlowsPage').then(module => ({ default: module.FlowsPage })));
const FlowStudioPage = lazy(() => import('./pages/FlowStudioPage').then(module => ({ default: module.FlowStudioPage })));
const AutomationPage = lazy(() => import('./pages/AutomationPage').then(module => ({ default: module.AutomationPage })));

// Loading component with reduced motion support and performance optimization
const LoadingFallback: FC<{ message?: string }> = ({ message = 'Loading...' }) => {
  const reducedMotion = prefersReducedMotion();
  
  return (
    <div className="flex items-center justify-center min-h-screen bg-brand-paper">
      <div className="text-center">
        <div 
          className={`inline-block h-8 w-8 border-4 border-brand-accent border-r-transparent rounded-full ${
            reducedMotion ? '' : 'animate-spin'
          }`}
          role="status"
          aria-label={message}
        />
        <p className="mt-4 text-brand-gray font-medium">{message}</p>
      </div>
    </div>
  );
};

// Add CSS for spinner animation with reduced motion support
const spinnerStyles = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  
  .animate-spin {
    animation: spin 1s linear infinite;
  }
  
  @media (prefers-reduced-motion: reduce) {
    .animate-spin {
      animation: none !important;
    }
  }
`;

// Inject spinner styles with performance optimization
if (typeof document !== 'undefined' && import.meta.env.DEV) {
  const existingStyle = document.getElementById('app-spinner-styles');
  if (!existingStyle) {
    const style = document.createElement('style');
    style.id = 'app-spinner-styles';
    style.textContent = spinnerStyles;
    document.head.appendChild(style);
  }
}

const App: FC = () => {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<(() => void) | null>(null);

  useEffect(() => {
    // Initialize PWA features and performance monitoring
    const initializeApp = async () => {
      try {
        // Initialize performance monitoring first
        const performanceMonitor = initializePerformanceMonitoring();
        console.log('Performance monitoring initialized');

        // Initialize route optimizations
        initializeRouteOptimizations();
        console.log('Route optimizations initialized');

        // Initialize offline storage
        await initializeOfflineStorage();
        console.log('Offline storage initialized');

        // Initialize push notifications
        await initializePushNotifications();
        console.log('Push notifications initialized');

        // Register service worker
        await registerServiceWorker({
          onSuccess: () => {
            console.log('Service Worker registered successfully');
          },
          onUpdate: () => {
            console.log('New content available');
            setShowUpdatePrompt(true);
          },
          onOffline: () => {
            setIsOffline(true);
            console.log('App is now offline');
          },
          onOnline: () => {
            setIsOffline(false);
            console.log('App is now online');
          }
        });

        // Setup network monitoring
        setupNetworkMonitoring({
          onOffline: () => setIsOffline(true),
          onOnline: () => setIsOffline(false)
        });

        // Setup PWA install prompt
        const triggerInstall = setupPWAInstallPrompt();
        setInstallPrompt(() => triggerInstall);

        // Don't show automatic install prompt - only on user gesture
        // The install prompt will be available via canShowInstallPrompt()

        // Report performance metrics after initialization
        setTimeout(() => {
          performanceMonitor.reportMetrics();
          performanceMonitor.sendMetricsToAnalytics();
        }, 2000);

      } catch (error) {
        console.error('Failed to initialize app features:', error);
      }
    };

    initializeApp();
  }, []);

  const handleUpdateApp = () => {
    window.location.reload();
  };

  const handleInstallApp = async () => {
    const success = await showInstallPrompt();
    if (success) {
      setShowInstallPrompt(false);
    }
  };

  return (
    <AppErrorBoundary>
      <I18nextProvider i18n={i18n}>
        <AccessibilityProvider>
          <ThemeProvider>
            <DemoModeProvider>
              <AuthProvider>
        <Router future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true
        }}>
        {/* Demo mode banner */}
        <DemoBanner />
        
        {/* Offline indicator */}
        {isOffline && (
          <div className="fixed top-0 left-0 right-0 bg-orange-500 text-white text-center py-2 px-4 z-50">
            <span className="text-sm font-medium">
              📱 You're offline - Changes will sync when connection is restored
            </span>
          </div>
        )}

        {/* Update prompt */}
        {showUpdatePrompt && (
          <div className="fixed top-0 left-0 right-0 bg-blue-500 text-white text-center py-2 px-4 z-50">
            <span className="text-sm font-medium mr-4">
              🔄 New version available!
            </span>
            <button
              onClick={handleUpdateApp}
              className="bg-white text-blue-500 px-3 py-1 rounded text-sm font-medium hover:bg-gray-100"
            >
              Update Now
            </button>
            <button
              onClick={() => setShowUpdatePrompt(false)}
              className="ml-2 text-white hover:text-gray-200"
            >
              ✕
            </button>
          </div>
        )}

        {/* Install prompt */}
        {showInstallPrompt && canShowInstallPrompt() && (
          <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 bg-white border border-gray-200 rounded-lg shadow-lg p-4 z-50">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <span className="text-2xl">📱</span>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-gray-900">
                  Install AutoBotZ PM
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  Get the full app experience with offline access and notifications.
                </p>
                <div className="mt-3 flex space-x-2">
                  <button
                    onClick={handleInstallApp}
                    className="bg-blue-500 text-white px-3 py-1 rounded text-sm font-medium hover:bg-blue-600"
                  >
                    Install
                  </button>
                  <button
                    onClick={() => setShowInstallPrompt(false)}
                    className="text-gray-500 hover:text-gray-700 text-sm"
                  >
                    Not now
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <Suspense fallback={<LoadingFallback message="Loading application..." />}>
          <Routes>
            {/* Landing page - no layout */}
            <Route path="/" element={<Landing />} />
            
            {/* Authentication routes - no layout */}
            <Route path="/login" element={
              <LazyErrorBoundary>
                <Suspense fallback={<LoadingFallback message="Loading login..." />}>
                  <LoginPage />
                </Suspense>
              </LazyErrorBoundary>
            } />
            <Route path="/register" element={
              <Suspense fallback={<LoadingFallback message="Loading registration..." />}>
                <RegisterPage />
              </Suspense>
            } />
            <Route path="/forgot-password" element={
              <Suspense fallback={<LoadingFallback message="Loading password reset..." />}>
                <ForgotPasswordPage />
              </Suspense>
            } />
            
            {/* App routes with layout */}
            <Route path="/app" element={<Layout />}>
              <Route index element={
                <Suspense fallback={<LoadingFallback message="Loading dashboard..." />}>
                  <HomePage />
                </Suspense>
              } />
              
              {/* Protected routes with lazy loading */}
              <Route path="projects" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading projects..." />}>
                    <ProjectsPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="projects/:projectId" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading project details..." />}>
                    <ProjectDetailPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="projects/:projectId/boards/:boardId" element={
                <ProtectedRoute>
                  <ErrorBoundary>
                    <Suspense fallback={<LoadingFallback message="Loading board..." />}>
                      <BoardPage />
                    </Suspense>
                  </ErrorBoundary>
                </ProtectedRoute>
              } />
              
              <Route path="reports" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading reports..." />}>
                    <ReportsPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="admin" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading admin panel..." />}>
                    <AdminPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="import-export" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading import/export..." />}>
                    <ImportExportPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="documents/studio" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading document studio..." />}>
                    <DocumentStudioPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="documents/studio/:documentId" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading document..." />}>
                    <DocumentStudioPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="templates" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading templates..." />}>
                    <TemplatesPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="flows" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading flows..." />}>
                    <FlowsPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="flows/:flowId" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading flow..." />}>
                    <FlowsPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="flows/studio" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading flow studio..." />}>
                    <FlowStudioPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="flows/studio/:flowId" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading flow studio..." />}>
                    <FlowStudioPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path="automation" element={
                <ProtectedRoute>
                  <Suspense fallback={<LoadingFallback message="Loading automation..." />}>
                    <AutomationPage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              {/* Catch all route for app */}
              <Route path="*" element={<Navigate to="/app" replace />} />
            </Route>
            
            {/* Dashboard redirect route - outside of /app parent */}
            <Route path="/dashboard" element={<Navigate to="/app" replace />} />
          </Routes>
        </Suspense>
        </Router>
              </AuthProvider>
            </DemoModeProvider>
          </ThemeProvider>
        </AccessibilityProvider>
      </I18nextProvider>
    </AppErrorBoundary>
  );
};

export default App;