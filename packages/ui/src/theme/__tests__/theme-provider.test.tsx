/**
 * Tests for AutoBotZ PM Theme Provider
 */

import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { ThemeProvider, useTheme, useThemeStyles } from '../theme-provider';
import { roleThemes, documentColors } from '../colors';

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Mock matchMedia
const matchMediaMock = vi.fn().mockImplementation(query => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
}));

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: matchMediaMock,
});

// Test component that uses theme
function TestComponent() {
  const { config, getCurrentTheme, getDocumentTheme, isDarkMode, toggleDarkMode } = useTheme();
  const styles = useThemeStyles();
  
  return (
    <div>
      <div data-testid="role">{config.role}</div>
      <div data-testid="dark-mode">{isDarkMode.toString()}</div>
      <div data-testid="primary-color">{styles.primaryColor}</div>
      <div data-testid="current-theme">{getCurrentTheme().name}</div>
      <button onClick={toggleDarkMode} data-testid="toggle-dark">
        Toggle Dark Mode
      </button>
      <div data-testid="pdd-theme">{getDocumentTheme('PDD').primary}</div>
    </div>
  );
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    matchMediaMock.mockClear();
  });

  afterEach(() => {
    document.documentElement.className = '';
  });

  it('should provide default theme configuration', () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('role')).toHaveTextContent('PM');
    expect(screen.getByTestId('dark-mode')).toHaveTextContent('false');
    expect(screen.getByTestId('current-theme')).toHaveTextContent('Product Manager');
  });

  it('should apply initial configuration', () => {
    render(
      <ThemeProvider initialConfig={{ role: 'BA', darkMode: true }}>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('role')).toHaveTextContent('BA');
    expect(screen.getByTestId('dark-mode')).toHaveTextContent('true');
    expect(screen.getByTestId('current-theme')).toHaveTextContent('Business Analyst');
  });

  it('should load configuration from localStorage', () => {
    const savedConfig = {
      role: 'SA',
      darkMode: true,
      highContrast: false,
      colorBlindMode: false,
      reducedMotion: false,
    };
    
    localStorageMock.getItem.mockReturnValue(JSON.stringify(savedConfig));

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('role')).toHaveTextContent('SA');
    expect(screen.getByTestId('dark-mode')).toHaveTextContent('true');
  });

  it('should save configuration to localStorage', () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'autobotz-theme',
      expect.stringContaining('"role":"PM"')
    );
  });

  it('should toggle dark mode', () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    const toggleButton = screen.getByTestId('toggle-dark');
    
    expect(screen.getByTestId('dark-mode')).toHaveTextContent('false');
    
    act(() => {
      toggleButton.click();
    });

    expect(screen.getByTestId('dark-mode')).toHaveTextContent('true');
  });

  it('should apply theme classes to document', () => {
    render(
      <ThemeProvider initialConfig={{ role: 'PA', darkMode: true, highContrast: true }}>
        <TestComponent />
      </ThemeProvider>
    );

    expect(document.documentElement.classList.contains('theme-pa')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
  });

  it('should provide correct theme colors', () => {
    render(
      <ThemeProvider initialConfig={{ role: 'BA' }}>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('primary-color')).toHaveTextContent(roleThemes.BA.primary);
  });

  it('should provide document theme colors', () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('pdd-theme')).toHaveTextContent(documentColors.PDD.primary);
  });

  it('should handle invalid localStorage data gracefully', () => {
    localStorageMock.getItem.mockReturnValue('invalid-json');

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    // Should fall back to default configuration
    expect(screen.getByTestId('role')).toHaveTextContent('PM');
  });

  it('should detect system preferences', () => {
    const darkModeQuery = {
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };

    matchMediaMock.mockImplementation(query => {
      if (query === '(prefers-color-scheme: dark)') {
        return darkModeQuery;
      }
      return {
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
    });

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(darkModeQuery.addEventListener).toHaveBeenCalled();
  });
});

describe('useTheme hook', () => {
  it('should throw error when used outside provider', () => {
    // Suppress console.error for this test
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    expect(() => {
      render(<TestComponent />);
    }).toThrow('useTheme must be used within a ThemeProvider');
    
    consoleSpy.mockRestore();
  });
});

describe('useThemeStyles hook', () => {
  function StylesTestComponent() {
    const styles = useThemeStyles();
    
    return (
      <div>
        <div data-testid="gradient">{styles.gradient}</div>
        <div data-testid="is-dark">{styles.isDark.toString()}</div>
        <div data-testid="pdd-styles">{JSON.stringify(styles.getDocumentStyles('PDD'))}</div>
      </div>
    );
  }

  it('should provide theme-aware styles', () => {
    render(
      <ThemeProvider initialConfig={{ role: 'PM' }}>
        <StylesTestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('gradient')).toHaveTextContent('linear-gradient');
    expect(screen.getByTestId('is-dark')).toHaveTextContent('false');
  });

  it('should provide document-specific styles', () => {
    render(
      <ThemeProvider>
        <StylesTestComponent />
      </ThemeProvider>
    );

    const pddStyles = JSON.parse(screen.getByTestId('pdd-styles').textContent || '{}');
    expect(pddStyles.primary).toBe(documentColors.PDD.primary);
  });
});