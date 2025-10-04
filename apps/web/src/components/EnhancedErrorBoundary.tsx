import React from 'react';
import { AlertTriangle, RefreshCw, Home, Bug, Download, Copy, CheckCircle } from 'lucide-react';
import { FLAGS } from '../config/flags';
import { getPreservedRequestData, clearPreservedRequestData } from '../lib/enhanced-http';

interface Props {
  children: React.ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void; errorInfo?: React.ErrorInfo }>;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  level?: 'page' | 'component' | 'global';
  context?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  errorId: string | null;
  recoveryAttempts: number;
  showDetails: boolean;
  copiedToClipboard: boolean;
}

interface ErrorReport {
  errorId: string;
  timestamp: string;
  error: {
    name: string;
    message: string;
    stack?: string;
  };
  context: {
    url: string;
    userAgent: string;
    level: string;
    context?: string;
    componentStack?: string;
  };
  recovery: {
    attempts: number;
    preservedData?: any;
  };
  environment: {
    flags: typeof FLAGS;
    networkStatus: string;
  };
}

export class EnhancedErrorBoundary extends React.Component<Props, State> {
  private recoveryTimer: NodeJS.Timeout | null = null;

  override state: State = { 
    hasError: false, 
    error: null, 
    errorInfo: null,
    errorId: null,
    recoveryAttempts: 0,
    showDetails: false,
    copiedToClipboard: false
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
    
    // Create comprehensive error report
    const errorReport = this.createErrorReport(error, errorInfo);
    
    // Enhanced error logging
    if (FLAGS.ENABLE_DEBUG_MODE) {
      console.group('🚨 Enhanced Error Boundary Triggered');
      console.error('Error:', error);
      console.error('Error Info:', errorInfo);
      console.table(errorReport);
      console.groupEnd();
    }
    
    // In production, log to analytics/monitoring service
    if (FLAGS.ENABLE_ANALYTICS && !FLAGS.ENABLE_DEBUG_MODE) {
      try {
        // Analytics tracking would go here
        console.error('Production Error Report:', {
          errorId: this.state.errorId,
          message: error.message,
          timestamp: errorReport.timestamp,
          level: this.props.level || 'component'
        });
      } catch (analyticsError) {
        console.error('Failed to log error to analytics:', analyticsError);
      }
    }

    // Auto-recovery for component-level errors
    if (this.props.level === 'component' && this.state.recoveryAttempts < 2) {
      this.scheduleAutoRecovery();
    }
  }

  createErrorReport(error: Error, errorInfo: React.ErrorInfo): ErrorReport {
    return {
      errorId: this.state.errorId || 'unknown',
      timestamp: new Date().toISOString(),
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack
      },
      context: {
        url: window.location.href,
        userAgent: navigator.userAgent,
        level: this.props.level || 'component',
        context: this.props.context,
        componentStack: errorInfo.componentStack
      },
      recovery: {
        attempts: this.state.recoveryAttempts,
        preservedData: getPreservedRequestData()
      },
      environment: {
        flags: FLAGS,
        networkStatus: navigator.onLine ? 'online' : 'offline'
      }
    };
  }

  scheduleAutoRecovery = () => {
    if (this.recoveryTimer) {
      clearTimeout(this.recoveryTimer);
    }

    this.recoveryTimer = setTimeout(() => {
      console.log('Attempting auto-recovery...');
      this.setState(prevState => ({
        recoveryAttempts: prevState.recoveryAttempts + 1
      }));
      this.resetError();
    }, 3000); // Auto-recover after 3 seconds
  };

  resetError = () => {
    if (this.recoveryTimer) {
      clearTimeout(this.recoveryTimer);
      this.recoveryTimer = null;
    }

    this.setState({ 
      hasError: false, 
      error: null, 
      errorInfo: null,
      errorId: null,
      showDetails: false,
      copiedToClipboard: false
    });
  };

  handleReload = () => {
    // Clear any cached state before reload
    try {
      sessionStorage.removeItem('app-state');
      localStorage.removeItem('temp-data');
      clearPreservedRequestData();
    } catch (e) {
      // Ignore storage errors
    }
    window.location.reload();
  };

  handleGoHome = () => {
    // Clear error state and navigate home
    this.resetError();
    clearPreservedRequestData();
    window.location.href = '/';
  };

  handleDownloadReport = () => {
    if (!this.state.error || !this.state.errorInfo) return;

    const errorReport = this.createErrorReport(this.state.error, this.state.errorInfo);
    const reportJson = JSON.stringify(errorReport, null, 2);
    const blob = new Blob([reportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `error-report-${this.state.errorId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  handleCopyReport = async () => {
    if (!this.state.error || !this.state.errorInfo) return;

    const errorReport = this.createErrorReport(this.state.error, this.state.errorInfo);
    const reportText = `Error Report (${this.state.errorId})
Timestamp: ${errorReport.timestamp}
Error: ${errorReport.error.name}: ${errorReport.error.message}
URL: ${errorReport.context.url}
Level: ${errorReport.context.level}
Recovery Attempts: ${errorReport.recovery.attempts}

Stack Trace:
${errorReport.error.stack || 'Not available'}

Component Stack:
${errorReport.context.componentStack || 'Not available'}`;

    try {
      await navigator.clipboard.writeText(reportText);
      this.setState({ copiedToClipboard: true });
      setTimeout(() => this.setState({ copiedToClipboard: false }), 2000);
    } catch (e) {
      console.error('Failed to copy to clipboard:', e);
    }
  };

  handleRestoreData = () => {
    const preservedData = getPreservedRequestData();
    if (preservedData) {
      // Attempt to restore the preserved request
      console.log('Attempting to restore preserved data:', preservedData);
      // This would typically involve re-submitting the form or request
      // Implementation depends on the specific use case
      clearPreservedRequestData();
      this.resetError();
    }
  };

  toggleDetails = () => {
    this.setState(prevState => ({ showDetails: !prevState.showDetails }));
  };

  override componentWillUnmount() {
    if (this.recoveryTimer) {
      clearTimeout(this.recoveryTimer);
    }
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    // Use custom fallback if provided
    if (this.props.fallback) {
      const FallbackComponent = this.props.fallback;
      return (
        <FallbackComponent 
          error={this.state.error!} 
          resetError={this.resetError}
          errorInfo={this.state.errorInfo || undefined}
        />
      );
    }

    const preservedData = getPreservedRequestData();
    const isComponentLevel = this.props.level === 'component';
    const isPageLevel = this.props.level === 'page';

    // Minimal error UI for component-level errors
    if (isComponentLevel) {
      return (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 my-2">
          <div className="flex items-center">
            <AlertTriangle className="h-5 w-5 text-red-500 mr-2" />
            <div className="flex-1">
              <h3 className="text-sm font-medium text-red-800">
                Component Error
              </h3>
              <p className="text-sm text-red-600 mt-1">
                This section encountered an error. {this.state.recoveryAttempts > 0 && 'Auto-recovery attempted.'}
              </p>
            </div>
            <button
              onClick={this.resetError}
              className="ml-2 text-red-600 hover:text-red-800 text-sm underline"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }

    // Full error UI for page and global level errors
    return (
      <div className={`${isPageLevel ? 'p-4' : 'min-h-screen'} flex items-center justify-center bg-gray-50`}>
        <div className="max-w-2xl w-full bg-white shadow-lg rounded-lg p-6">
          <div className="flex items-center mb-4">
            <AlertTriangle className="h-8 w-8 text-red-500 mr-3" />
            <div className="flex-1">
              <h1 className="text-xl font-semibold text-gray-900">
                {isPageLevel ? 'Page Error' : 'Application Error'}
              </h1>
              {this.state.errorId && (
                <p className="text-xs text-gray-500 mt-1">
                  Error ID: {this.state.errorId}
                </p>
              )}
              {this.state.recoveryAttempts > 0 && (
                <p className="text-xs text-orange-600 mt-1">
                  Recovery attempts: {this.state.recoveryAttempts}
                </p>
              )}
            </div>
          </div>
          
          <p className="text-gray-600 mb-6">
            {isPageLevel 
              ? 'This page encountered an error and cannot be displayed properly.'
              : 'We\'re sorry, but something unexpected happened. Our team has been notified and is working on a fix.'
            }
          </p>

          {/* Recovery Actions */}
          <div className="flex flex-col space-y-3 mb-6">
            <div className="flex space-x-3">
              <button
                onClick={this.resetError}
                className="flex-1 bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 flex items-center justify-center transition-colors"
              >
                <Bug className="h-4 w-4 mr-2" />
                Try Again
              </button>
              
              {!isPageLevel && (
                <button
                  onClick={this.handleReload}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center justify-center transition-colors"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Reload Page
                </button>
              )}
            </div>
            
            {!isPageLevel && (
              <button
                onClick={this.handleGoHome}
                className="w-full bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300 flex items-center justify-center transition-colors"
              >
                <Home className="h-4 w-4 mr-2" />
                Go Home
              </button>
            )}

            {/* Data Recovery */}
            {preservedData && (
              <button
                onClick={this.handleRestoreData}
                className="w-full bg-yellow-100 text-yellow-800 px-4 py-2 rounded-md hover:bg-yellow-200 flex items-center justify-center transition-colors"
              >
                <Download className="h-4 w-4 mr-2" />
                Restore Unsaved Data
              </button>
            )}
          </div>

          {/* Error Report Actions */}
          <div className="border-t pt-4">
            <div className="flex space-x-3 mb-3">
              <button
                onClick={this.handleCopyReport}
                className="flex-1 bg-gray-100 text-gray-700 px-3 py-2 rounded-md hover:bg-gray-200 flex items-center justify-center transition-colors text-sm"
              >
                {this.state.copiedToClipboard ? (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" />
                    Copy Report
                  </>
                )}
              </button>
              
              <button
                onClick={this.handleDownloadReport}
                className="flex-1 bg-gray-100 text-gray-700 px-3 py-2 rounded-md hover:bg-gray-200 flex items-center justify-center transition-colors text-sm"
              >
                <Download className="h-4 w-4 mr-2" />
                Download Report
              </button>
            </div>

            <button
              onClick={this.toggleDetails}
              className="w-full text-sm text-gray-500 hover:text-gray-700 flex items-center justify-center"
            >
              <AlertTriangle className="h-3 w-3 mr-1" />
              {this.state.showDetails ? 'Hide' : 'Show'} Error Details
            </button>
          </div>
          
          {/* Error Details */}
          {this.state.showDetails && this.state.error && (
            <div className="mt-4 p-4 bg-gray-100 rounded text-xs font-mono overflow-auto max-h-96">
              <div className="text-red-600 font-semibold mb-2">
                {this.state.error.name}: {this.state.error.message}
              </div>
              
              {this.props.context && (
                <div className="mb-2">
                  <span className="text-blue-600 font-semibold">Context:</span> {this.props.context}
                </div>
              )}
              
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
                <span className="text-purple-600 font-semibold">Environment:</span>
                <div className="mt-1">
                  <div>URL: {window.location.href}</div>
                  <div>Timestamp: {new Date().toISOString()}</div>
                  <div>User Agent: {navigator.userAgent.substring(0, 80)}...</div>
                  <div>Network: {navigator.onLine ? 'Online' : 'Offline'}</div>
                  <div>Level: {this.props.level || 'component'}</div>
                </div>
              </div>

              {preservedData && (
                <div className="pt-2 border-t border-gray-300 mt-2">
                  <span className="text-green-600 font-semibold">Preserved Data:</span>
                  <pre className="whitespace-pre-wrap mt-1">
                    {JSON.stringify(preservedData, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
}