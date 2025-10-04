import React, { createContext, useContext, ReactNode } from 'react';
import { useAccessibility } from '../../hooks/useAccessibility';
import { SkipLinks } from './SkipLinks';
import { LiveRegion } from './LiveRegion';

interface AccessibilityContextType {
  announce: (message: string, priority?: 'polite' | 'assertive') => void;
  getAriaLabel: (key: string, values?: Record<string, any>) => string;
  preferences: any;
  updatePreferences: (updates: any) => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | null>(null);

export const useAccessibilityContext = () => {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error('useAccessibilityContext must be used within AccessibilityProvider');
  }
  return context;
};

interface AccessibilityProviderProps {
  children: ReactNode;
}

export const AccessibilityProvider: React.FC<AccessibilityProviderProps> = ({ children }) => {
  const accessibility = useAccessibility();

  return (
    <AccessibilityContext.Provider value={accessibility}>
      <SkipLinks />
      {children}
      {/* Live region for announcements */}
      {accessibility.announcements.map((message, index) => (
        <LiveRegion
          key={index}
          message={message}
          priority="polite"
          clearAfter={3000}
          onClear={() => accessibility.clearAnnouncements()}
        />
      ))}
    </AccessibilityContext.Provider>
  );
};

export default AccessibilityProvider;