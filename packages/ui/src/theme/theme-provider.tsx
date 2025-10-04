/**
 * AutoBotZ PM Theme Provider
 * Provides theme context and role-based theming
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { roleThemes, documentColors, darkModeColors, type RoleType, type DocumentType } from './colors';

export interface ThemeConfig {
  role: RoleType;
  documentType?: DocumentType;
  darkMode: boolean;
  highContrast: boolean;
  colorBlindMode: boolean;
  reducedMotion: boolean;
}

export interface ThemeContextValue {
  config: ThemeConfig;
  updateTheme: (updates: Partial<ThemeConfig>) => void;
  getCurrentTheme: () => typeof roleThemes[RoleType];
  getDocumentTheme: (type: DocumentType) => typeof documentColors[DocumentType];
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

const defaultConfig: ThemeConfig = {
  role: 'PM',
  darkMode: false,
  highContrast: false,
  colorBlindMode: false,
  reducedMotion: false,
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export interface ThemeProviderProps {
  children: React.ReactNode;
  initialConfig?: Partial<ThemeConfig>;
}

export function ThemeProvider({ children, initialConfig }: ThemeProviderProps) {
  const [config, setConfig] = useState<ThemeConfig>(() => {
    // Load from localStorage if available
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('autobotz-theme');
      if (saved) {
        try {
          return { ...defaultConfig, ...JSON.parse(saved), ...initialConfig };
        } catch {
          // Fallback to default if parsing fails
        }
      }
    }
    return { ...defaultConfig, ...initialConfig };
  });

  // Save to localStorage whenever config changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('autobotz-theme', JSON.stringify(config));
    }
  }, [config]);

  // Apply theme classes to document
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      
      // Remove all theme classes
      root.classList.remove('theme-pm', 'theme-ba', 'theme-pa', 'theme-sa');
      root.classList.remove('dark', 'high-contrast', 'color-blind', 'reduced-motion');
      
      // Apply current theme classes
      root.classList.add(roleThemes[config.role].className);
      
      if (config.darkMode) root.classList.add('dark');
      if (config.highContrast) root.classList.add('high-contrast');
      if (config.colorBlindMode) root.classList.add('color-blind');
      if (config.reducedMotion) root.classList.add('reduced-motion');
    }
  }, [config]);

  // Detect system preferences
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Dark mode preference
      const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleDarkModeChange = (e: MediaQueryListEvent) => {
        if (!localStorage.getItem('autobotz-theme-dark-override')) {
          setConfig(prev => ({ ...prev, darkMode: e.matches }));
        }
      };
      darkModeQuery.addEventListener('change', handleDarkModeChange);

      // Reduced motion preference
      const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      const handleMotionChange = (e: MediaQueryListEvent) => {
        setConfig(prev => ({ ...prev, reducedMotion: e.matches }));
      };
      motionQuery.addEventListener('change', handleMotionChange);

      // High contrast preference
      const contrastQuery = window.matchMedia('(prefers-contrast: high)');
      const handleContrastChange = (e: MediaQueryListEvent) => {
        setConfig(prev => ({ ...prev, highContrast: e.matches }));
      };
      contrastQuery.addEventListener('change', handleContrastChange);

      return () => {
        darkModeQuery.removeEventListener('change', handleDarkModeChange);
        motionQuery.removeEventListener('change', handleMotionChange);
        contrastQuery.removeEventListener('change', handleContrastChange);
      };
    }
  }, []);

  const updateTheme = (updates: Partial<ThemeConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }));
  };

  const getCurrentTheme = () => roleThemes[config.role];

  const getDocumentTheme = (type: DocumentType) => documentColors[type];

  const toggleDarkMode = () => {
    const newDarkMode = !config.darkMode;
    setConfig(prev => ({ ...prev, darkMode: newDarkMode }));
    
    // Set override flag to prevent system preference from overriding user choice
    if (typeof window !== 'undefined') {
      localStorage.setItem('autobotz-theme-dark-override', 'true');
    }
  };

  const value: ThemeContextValue = {
    config,
    updateTheme,
    getCurrentTheme,
    getDocumentTheme,
    isDarkMode: config.darkMode,
    toggleDarkMode,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

// Hook for getting theme-aware styles
export function useThemeStyles() {
  const { config, getCurrentTheme, getDocumentTheme } = useTheme();
  const currentTheme = getCurrentTheme();

  return {
    // Role-based styles
    primaryColor: currentTheme.primary,
    accentColor: currentTheme.accent,
    secondaryColor: currentTheme.secondary,
    highlightColor: currentTheme.highlight,
    gradient: `linear-gradient(135deg, ${currentTheme.gradient[0]} 0%, ${currentTheme.gradient[1]} 100%)`,
    cardGradient: `linear-gradient(135deg, ${currentTheme.cardGradient[0]} 0%, ${currentTheme.cardGradient[1]} 100%)`,
    
    // Document-specific styles
    getDocumentStyles: (type: DocumentType) => {
      const docTheme = getDocumentTheme(type);
      return {
        primary: docTheme.primary,
        secondary: docTheme.secondary,
        accent: docTheme.accent,
        background: docTheme.background,
        gradient: `linear-gradient(135deg, ${docTheme.gradient[0]} 0%, ${docTheme.gradient[1]} 100%)`,
      };
    },
    
    // Utility functions
    isDark: config.darkMode,
    isHighContrast: config.highContrast,
    isColorBlind: config.colorBlindMode,
    isReducedMotion: config.reducedMotion,
  };
}