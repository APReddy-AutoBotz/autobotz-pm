/**
 * Emergency Stub Manager
 * Utility to dynamically replace failed components with safe stubs
 */

import React from 'react';
import { EMERGENCY_STUBS, type EmergencyStubName } from '../components/emergency-stubs/EmergencyStubs';

interface ComponentFailure {
  componentName: string;
  error: Error;
  timestamp: number;
  stackTrace?: string;
}

class EmergencyStubManager {
  private failedComponents = new Set<string>();
  private failures: ComponentFailure[] = [];
  private maxFailures = 100; // Prevent memory leaks

  /**
   * Register a component failure and return appropriate stub
   */
  handleComponentFailure(
    componentName: string, 
    error: Error,
    fallbackComponent?: React.ComponentType
  ): React.ComponentType {
    // Log the failure
    this.logFailure(componentName, error);
    
    // Mark component as failed
    this.failedComponents.add(componentName);
    
    // Return emergency stub if available, otherwise fallback or null component
    const stubName = componentName as EmergencyStubName;
    if (EMERGENCY_STUBS[stubName]) {
      console.warn(`[EMERGENCY STUB MANAGER] Using emergency stub for ${componentName}`);
      return EMERGENCY_STUBS[stubName];
    }
    
    if (fallbackComponent) {
      console.warn(`[EMERGENCY STUB MANAGER] Using provided fallback for ${componentName}`);
      return fallbackComponent;
    }
    
    // Return a generic stub component
    console.warn(`[EMERGENCY STUB MANAGER] Using generic stub for ${componentName}`);
    return this.createGenericStub(componentName, error.message);
  }

  /**
   * Check if a component has previously failed
   */
  hasComponentFailed(componentName: string): boolean {
    return this.failedComponents.has(componentName);
  }

  /**
   * Get all failed components
   */
  getFailedComponents(): string[] {
    return Array.from(this.failedComponents);
  }

  /**
   * Get failure history
   */
  getFailureHistory(): ComponentFailure[] {
    return [...this.failures];
  }

  /**
   * Clear failure history (useful for testing)
   */
  clearFailures(): void {
    this.failedComponents.clear();
    this.failures = [];
  }

  /**
   * Create a generic stub for components without predefined stubs
   */
  private createGenericStub(componentName: string, errorMessage: string): React.ComponentType {
    return () => {
      React.useEffect(() => {
        console.warn(
          `[GENERIC STUB] ${componentName} failed to load: ${errorMessage}`
        );
      }, []);
      
      return null;
    };
  }

  /**
   * Log component failure
   */
  private logFailure(componentName: string, error: Error): void {
    const failure: ComponentFailure = {
      componentName,
      error,
      timestamp: Date.now(),
      stackTrace: error.stack,
    };
    
    this.failures.push(failure);
    
    // Prevent memory leaks by limiting failure history
    if (this.failures.length > this.maxFailures) {
      this.failures.shift();
    }
    
    // Log to console for debugging
    console.error(`[COMPONENT FAILURE] ${componentName}:`, error);
  }

  /**
   * Generate failure report for debugging
   */
  generateFailureReport(): string {
    const report = [
      '=== EMERGENCY STUB MANAGER REPORT ===',
      `Total Failed Components: ${this.failedComponents.size}`,
      `Total Failures Logged: ${this.failures.length}`,
      '',
      'Failed Components:',
      ...Array.from(this.failedComponents).map(name => `  - ${name}`),
      '',
      'Recent Failures:',
      ...this.failures.slice(-10).map(failure => 
        `  - ${failure.componentName}: ${failure.error.message} (${new Date(failure.timestamp).toISOString()})`
      ),
    ];
    
    return report.join('\n');
  }
}

// Singleton instance
export const emergencyStubManager = new EmergencyStubManager();

/**
 * Higher-order component to wrap components with emergency stub handling
 */
export function withEmergencyStub<P extends object>(
  Component: React.ComponentType<P>,
  componentName: string,
  fallbackComponent?: React.ComponentType<P>
): React.ComponentType<P> {
  return (props: P) => {
    // Check if component has previously failed
    if (emergencyStubManager.hasComponentFailed(componentName)) {
      const StubComponent = emergencyStubManager.handleComponentFailure(
        componentName,
        new Error('Previously failed component'),
        fallbackComponent
      );
      return React.createElement(StubComponent, props);
    }

    try {
      return React.createElement(Component, props);
    } catch (error) {
      const StubComponent = emergencyStubManager.handleComponentFailure(
        componentName,
        error as Error,
        fallbackComponent
      );
      return React.createElement(StubComponent, props);
    }
  };
}

/**
 * React hook to get emergency stub manager status
 */
export function useEmergencyStubStatus() {
  const [failedComponents, setFailedComponents] = React.useState<string[]>([]);
  const [failureCount, setFailureCount] = React.useState(0);

  React.useEffect(() => {
    const updateStatus = () => {
      setFailedComponents(emergencyStubManager.getFailedComponents());
      setFailureCount(emergencyStubManager.getFailureHistory().length);
    };

    // Update immediately
    updateStatus();

    // Set up periodic updates (every 5 seconds)
    const interval = setInterval(updateStatus, 5000);

    return () => clearInterval(interval);
  }, []);

  return {
    failedComponents,
    failureCount,
    hasFailures: failedComponents.length > 0,
    generateReport: () => emergencyStubManager.generateFailureReport(),
  };
}