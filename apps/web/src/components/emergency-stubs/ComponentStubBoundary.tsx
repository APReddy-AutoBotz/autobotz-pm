/**
 * Component Stub Boundary
 * Error boundary that automatically replaces failed components with emergency stubs
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { emergencyStubManager } from '../../utils/emergencyStubManager';

interface Props {
  children: ReactNode;
  componentName?: string;
  fallback?: React.ComponentType;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  stubComponent: React.ComponentType | null;
}

export class ComponentStubBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      stubComponent: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const { componentName, onError, fallback } = this.props;
    
    // Log error details
    console.error('[COMPONENT STUB BOUNDARY] Component error caught:', {
      componentName,
      error,
      errorInfo,
    });

    // Call custom error handler if provided
    if (onError) {
      onError(error, errorInfo);
    }

    // Get emergency stub from manager
    const stubComponent = emergencyStubManager.handleComponentFailure(
      componentName || 'UnknownComponent',
      error,
      fallback
    );

    this.setState({
      error,
      errorInfo,
      stubComponent,
    });
  }

  render() {
    const { hasError, stubComponent } = this.state;
    const { children } = this.props;

    if (hasError && stubComponent) {
      return React.createElement(stubComponent);
    }

    return children;
  }
}

/**
 * Higher-order component to wrap any component with stub boundary
 */
export function withStubBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  componentName: string,
  fallback?: React.ComponentType<P>
) {
  const WithStubBoundary = (props: P) => (
    <ComponentStubBoundary
      componentName={componentName}
      fallback={fallback}
    >
      <WrappedComponent {...props} />
    </ComponentStubBoundary>
  );

  WithStubBoundary.displayName = `withStubBoundary(${componentName})`;
  return WithStubBoundary;
}

/**
 * Utility component for wrapping potentially failing components
 */
export const SafeComponent: React.FC<{
  componentName: string;
  fallback?: React.ComponentType;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  children: ReactNode;
}> = ({ componentName, fallback, onError, children }) => (
  <ComponentStubBoundary
    componentName={componentName}
    fallback={fallback}
    onError={onError}
  >
    {children}
  </ComponentStubBoundary>
);