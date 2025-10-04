/**
 * Demo Mode Provider for graceful empty state rendering
 * Handles demo mode context and provides mock data when needed
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { FLAGS } from '../../config/flags';

export interface DemoModeContextType {
  isDemoMode: boolean;
  isLoading: boolean;
  showDemoBanner: boolean;
  dismissDemoBanner: () => void;
}

const DemoModeContext = createContext<DemoModeContextType | undefined>(undefined);

export function useDemoMode(): DemoModeContextType {
  const context = useContext(DemoModeContext);
  if (!context) {
    throw new Error('useDemoMode must be used within a DemoModeProvider');
  }
  return context;
}

interface DemoModeProviderProps {
  children: React.ReactNode;
}

export function DemoModeProvider({ children }: DemoModeProviderProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [showDemoBanner, setShowDemoBanner] = useState(false);
  const isDemoMode = FLAGS.DEMO_MODE;

  useEffect(() => {
    // Check demo mode status from API
    const checkDemoMode = async () => {
      try {
        if (isDemoMode) {
          const response = await fetch('/api/demo/status');
          if (response.ok) {
            setShowDemoBanner(true);
          }
        }
      } catch (error) {
        console.log('Demo mode check failed:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkDemoMode();
  }, [isDemoMode]);

  const dismissDemoBanner = () => {
    setShowDemoBanner(false);
    localStorage.setItem('demo-banner-dismissed', 'true');
  };

  // Check if banner was previously dismissed
  useEffect(() => {
    const dismissed = localStorage.getItem('demo-banner-dismissed');
    if (dismissed === 'true') {
      setShowDemoBanner(false);
    }
  }, []);

  const value: DemoModeContextType = {
    isDemoMode,
    isLoading,
    showDemoBanner,
    dismissDemoBanner
  };

  return (
    <DemoModeContext.Provider value={value}>
      {children}
    </DemoModeContext.Provider>
  );
}

/**
 * Demo Banner Component
 */
export function DemoBanner() {
  const { isDemoMode, showDemoBanner, dismissDemoBanner } = useDemoMode();

  if (!isDemoMode || !showDemoBanner) {
    return null;
  }

  return (
    <div className="bg-blue-50 border-b border-blue-200 px-4 py-3">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center space-x-3">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <div>
            <p className="text-sm text-blue-800">
              <strong>Demo Mode:</strong> You're viewing a demonstration with sample data. 
              No changes will be saved.
            </p>
          </div>
        </div>
        <button
          onClick={dismissDemoBanner}
          className="flex-shrink-0 text-blue-400 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-blue-50 rounded-md p-1"
          aria-label="Dismiss demo banner"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}