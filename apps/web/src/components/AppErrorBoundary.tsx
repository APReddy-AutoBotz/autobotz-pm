import React from 'react';
import { AlertTriangle, RefreshCw, Home, Bug } from 'lucide-react';
import { FLAGS } from '../config/flags';

interface Props {
  children: React.ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  errorId: string | null;
}

export class AppErrorBoundary extends React.Component<Props, State> {
  override state: State = { 
    hasError: false, 
    error: null, 
    errorInfo: null,
    errorId: null
  };

  static getDerivedStateFromError(error: Error): Partial<State> {
    const errorId = `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    return { 
      hasError: true, 
      error, 
      errorInfo: null,
      errorId
    };
  }

  override componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ errorInfo });
    
    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
    
    // Enhanced error logging
    const errorDetails = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      errorId: this.state.errorId,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
      flags: FLAGS
    };
    
    // Log error to console in development with full context
    if (FLAGS.ENABLE_DEBUG_MODE) {
      console.group('🚨 Error Boundary Triggered');
      console.error('Error:', error);
      console.error('Error Info:', errorInfo);
      console.table(errorDetails);
      console.groupEnd();
    }
    
    // In production, log to analytics/monitoring service
    if (FLAGS.ENABLE_ANALYTICS && !FLAGS.ENABLE_DEBUG_MODE) {
      try {
        // Analytics tracking would go here
        console.error('Production Error:', {
          errorId: this.state.errorId,
          message: error.message,
          timestamp: errorDetails.timestamp
        });
      } catch (analyticsError) {
        console.error('Failed to log error to analytics:', analyticsError);
      }
    }
  }

  resetError = () => {
    this.setState({ 
      hasError: false, 
      error: null, 
      errorInfo: null,
      errorId: null
    });
  };

  handleReload = () => {
    // Clear any cached state before reload
    try {
      sessionStorage.removeItem('app-state');
      localStorage.removeItem('temp-data');
    } catch (e) {
      // Ignore storage errors
    }
    window.location.reload();
  };

  handleGoHome = () => {
    // Clear error state and navigate home
    this.resetError();
    window.location.href = '/';
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    // Use custom fallback if provided
    if (this.props.fallback) {
      const FallbackComponent = this.props.fallback;
      return <FallbackComponent error={this.state.error!} resetError={this.resetError} />;
    }

    // Default error UI with enhanced features
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-6">
          <div className="flex items-center mb-4">
            <AlertTriangle className="h-8 w-8 text-red-500 mr-3" />
            <div>
              <h1 className="text-xl font-semibold text-gray-900">
                Something went wrong
              </h1>
              {this.state.errorId && (
                <p className="text-xs text-gray-500 mt-1">
                  Error ID: {this.state.errorId}
                </p>
              )}
            </div>
          </div>
          
          <p className="text-gray-600 mb-6">
            We're sorry, but something unexpected happened. Our team has been notified and is working on a fix.
          </p>
          
          <div className="flex flex-col space-y-3">
            <div className="flex space-x-3">
              <button
                onClick={this.handleReload}
                className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center justify-center transition-colors"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Reload Page
              </button>
              
              <button
                onClick={this.handleGoHome}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300 flex items-center justify-center transition-colors"
              >
                <Home className="h-4 w-4 mr-2" />
                Go Home
              </button>
            </div>
            
            <button
              onClick={this.resetError}
              className="w-full bg-green-100 text-green-800 px-4 py-2 rounded-md hover:bg-green-200 flex items-center justify-center transition-colors"
            >
              <Bug className="h-4 w-4 mr-2" />
              Try Again
            </button>
          </div>
          
          {FLAGS.ENABLE_DEBUG_MODE && this.state.error && (
            <details className="mt-6">
              <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700 flex items-center">
                <AlertTriangle className="h-3 w-3 mr-1" />
                Error Details (Development Only)
              </summary>
              <div className="mt-2 p-3 bg-gray-100 rounded text-xs font-mono overflow-auto max-h-60">
                <div className="text-red-600 font-semibold mb-2">
                  {this.state.error.name}: {this.state.error.message}
                </div>
                <div className="mb-2">
                  <span className="text-blue-600 font-semibold">Stack Trace:</span>
                  <pre className="whitespace-pre-wrap mt-1">
                    {this.state.error.stack}
                  </pre>
                </div>
                {this.state.errorInfo && (
                  <div className="pt-2 border-t border-gray-300">
                    <span className="text-blue-600 font-semibold">Component Stack:</span>
                    <pre className="whitespace-pre-wrap mt-1">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  </div>
                )}
                <div className="pt-2 border-t border-gray-300 mt-2">
                  <span className="text-purple-600 font-semibold">Context:</span>
                  <div className="mt-1">
                    <div>URL: {window.location.href}</div>
                    <div>Timestamp: {new Date().toISOString()}</div>
                    <div>User Agent: {navigator.userAgent.substring(0, 50)}...</div>
                  </div>
                </div>
              </div>
            </details>
          )}
        </div>
      </div>
    );
  }
}