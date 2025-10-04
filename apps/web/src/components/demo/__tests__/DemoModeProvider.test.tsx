/**
 * Tests for Demo Mode Provider
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DemoModeProvider, DemoBanner, useDemoMode } from '../DemoModeProvider';
import { FLAGS } from '../../../config/flags';

// Mock the flags
jest.mock('../../../config/flags', () => ({
  FLAGS: {
    DEMO_MODE: false
  }
}));

// Mock fetch
global.fetch = jest.fn();

// Test component to access demo mode context
const TestComponent = () => {
  const { isDemoMode, isLoading, showDemoBanner, dismissDemoBanner } = useDemoMode();
  
  return (
    <div>
      <div data-testid="demo-mode">{isDemoMode ? 'true' : 'false'}</div>
      <div data-testid="loading">{isLoading ? 'true' : 'false'}</div>
      <div data-testid="show-banner">{showDemoBanner ? 'true' : 'false'}</div>
      <button onClick={dismissDemoBanner} data-testid="dismiss-banner">
        Dismiss
      </button>
    </div>
  );
};

describe('DemoModeProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    (fetch as jest.Mock).mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should provide demo mode context when demo mode is disabled', async () => {
    (FLAGS as any).DEMO_MODE = false;
    
    render(
      <DemoModeProvider>
        <TestComponent />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      expect(screen.getByTestId('demo-mode')).toHaveTextContent('false');
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
      expect(screen.getByTestId('show-banner')).toHaveTextContent('false');
    });
  });

  it('should provide demo mode context when demo mode is enabled', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    render(
      <DemoModeProvider>
        <TestComponent />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      expect(screen.getByTestId('demo-mode')).toHaveTextContent('true');
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
      expect(screen.getByTestId('show-banner')).toHaveTextContent('true');
    });
    
    expect(fetch).toHaveBeenCalledWith('/api/demo/status');
  });

  it('should handle API error gracefully', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockRejectedValueOnce(new Error('API Error'));
    
    render(
      <DemoModeProvider>
        <TestComponent />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      expect(screen.getByTestId('demo-mode')).toHaveTextContent('true');
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
      expect(screen.getByTestId('show-banner')).toHaveTextContent('false');
    });
  });

  it('should dismiss banner and store preference', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    render(
      <DemoModeProvider>
        <TestComponent />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      expect(screen.getByTestId('show-banner')).toHaveTextContent('true');
    });
    
    fireEvent.click(screen.getByTestId('dismiss-banner'));
    
    expect(screen.getByTestId('show-banner')).toHaveTextContent('false');
    expect(localStorage.getItem('demo-banner-dismissed')).toBe('true');
  });

  it('should respect previously dismissed banner preference', async () => {
    (FLAGS as any).DEMO_MODE = true;
    localStorage.setItem('demo-banner-dismissed', 'true');
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    render(
      <DemoModeProvider>
        <TestComponent />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      expect(screen.getByTestId('demo-mode')).toHaveTextContent('true');
      expect(screen.getByTestId('show-banner')).toHaveTextContent('false');
    });
  });

  it('should throw error when used outside provider', () => {
    // Suppress console.error for this test
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    
    expect(() => {
      render(<TestComponent />);
    }).toThrow('useDemoMode must be used within a DemoModeProvider');
    
    consoleSpy.mockRestore();
  });
});

describe('DemoBanner', () => {
  const renderWithProvider = (demoMode = true, showBanner = true) => {
    const MockProvider = ({ children }: { children: React.ReactNode }) => {
      const value = {
        isDemoMode: demoMode,
        isLoading: false,
        showDemoBanner: showBanner,
        dismissDemoBanner: jest.fn()
      };
      
      return (
        <div>
          {React.cloneElement(children as React.ReactElement, { 
            ...value 
          })}
        </div>
      );
    };
    
    return render(
      <MockProvider>
        <DemoBanner />
      </MockProvider>
    );
  };

  it('should not render when demo mode is disabled', () => {
    (FLAGS as any).DEMO_MODE = false;
    
    render(
      <DemoModeProvider>
        <DemoBanner />
      </DemoModeProvider>
    );
    
    expect(screen.queryByText(/Demo Mode/)).not.toBeInTheDocument();
  });

  it('should not render when banner is dismissed', () => {
    (FLAGS as any).DEMO_MODE = true;
    
    const TestWrapper = () => {
      const [showBanner, setShowBanner] = React.useState(false);
      const value = {
        isDemoMode: true,
        isLoading: false,
        showDemoBanner: showBanner,
        dismissDemoBanner: () => setShowBanner(false)
      };
      
      return (
        <div>
          <div data-testid="context-value" style={{ display: 'none' }}>
            {JSON.stringify(value)}
          </div>
          <DemoBanner />
        </div>
      );
    };
    
    render(<TestWrapper />);
    
    expect(screen.queryByText(/Demo Mode/)).not.toBeInTheDocument();
  });

  it('should render banner with correct content when demo mode is active', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    render(
      <DemoModeProvider>
        <DemoBanner />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      expect(screen.getByText(/Demo Mode:/)).toBeInTheDocument();
      expect(screen.getByText(/You're viewing a demonstration with sample data/)).toBeInTheDocument();
      expect(screen.getByText(/No changes will be saved/)).toBeInTheDocument();
    });
  });

  it('should have dismiss button that works', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    render(
      <DemoModeProvider>
        <DemoBanner />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      expect(screen.getByText(/Demo Mode:/)).toBeInTheDocument();
    });
    
    const dismissButton = screen.getByLabelText('Dismiss demo banner');
    expect(dismissButton).toBeInTheDocument();
    
    fireEvent.click(dismissButton);
    
    await waitFor(() => {
      expect(screen.queryByText(/Demo Mode:/)).not.toBeInTheDocument();
    });
  });

  it('should have proper accessibility attributes', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    render(
      <DemoModeProvider>
        <DemoBanner />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      const dismissButton = screen.getByLabelText('Dismiss demo banner');
      expect(dismissButton).toHaveAttribute('aria-label', 'Dismiss demo banner');
    });
  });

  it('should have proper styling classes', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    render(
      <DemoModeProvider>
        <DemoBanner />
      </DemoModeProvider>
    );
    
    await waitFor(() => {
      const banner = screen.getByText(/Demo Mode:/).closest('div');
      expect(banner).toHaveClass('bg-blue-50', 'border-b', 'border-blue-200');
    });
  });
});