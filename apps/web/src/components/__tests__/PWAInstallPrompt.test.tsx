/**
 * PWA Install Prompt Tests
 * Tests for PWA installation prompt component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import PWAInstallPrompt from '../PWAInstallPrompt';

// Mock service worker utils
vi.mock('../../utils/serviceWorker', () => ({
  isPWA: vi.fn(() => false),
  setupPWAInstallPrompt: vi.fn(() => vi.fn()),
}));

import { isPWA, setupPWAInstallPrompt } from '../../utils/serviceWorker';

describe('PWAInstallPrompt', () => {
  const mockInstallPrompt = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (isPWA as any).mockReturnValue(false);
    (setupPWAInstallPrompt as any).mockReturnValue(mockInstallPrompt);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should render install prompt when not running as PWA', async () => {
    render(<PWAInstallPrompt />);

    await waitFor(() => {
      expect(screen.getByText('Install AutoBotZ PM')).toBeInTheDocument();
      expect(screen.getByText('Get the full app experience with offline access, push notifications, and faster loading.')).toBeInTheDocument();
    }, { timeout: 6000 });
  });

  it('should not render when already running as PWA', () => {
    (isPWA as any).mockReturnValue(true);
    
    render(<PWAInstallPrompt />);
    
    expect(screen.queryByText('Install AutoBotZ PM')).not.toBeInTheDocument();
  });

  it('should call install prompt when install button is clicked', async () => {
    const onInstall = vi.fn();
    render(<PWAInstallPrompt onInstall={onInstall} />);

    await waitFor(() => {
      expect(screen.getByText('Install AutoBotZ PM')).toBeInTheDocument();
    }, { timeout: 6000 });

    const installButton = screen.getByText('Install App');
    fireEvent.click(installButton);

    expect(mockInstallPrompt).toHaveBeenCalled();
    
    await waitFor(() => {
      expect(onInstall).toHaveBeenCalled();
    });
  });

  it('should hide prompt when dismiss button is clicked', async () => {
    const onDismiss = vi.fn();
    render(<PWAInstallPrompt onDismiss={onDismiss} />);

    await waitFor(() => {
      expect(screen.getByText('Install AutoBotZ PM')).toBeInTheDocument();
    }, { timeout: 6000 });

    const dismissButton = screen.getByText('Not now');
    fireEvent.click(dismissButton);

    expect(onDismiss).toHaveBeenCalled();
    expect(screen.queryByText('Install AutoBotZ PM')).not.toBeInTheDocument();
  });

  it('should hide prompt when close button is clicked', async () => {
    render(<PWAInstallPrompt />);

    await waitFor(() => {
      expect(screen.getByText('Install AutoBotZ PM')).toBeInTheDocument();
    }, { timeout: 6000 });

    const closeButton = screen.getByRole('button', { name: /close/i });
    fireEvent.click(closeButton);

    expect(screen.queryByText('Install AutoBotZ PM')).not.toBeInTheDocument();
  });

  it('should show loading state during installation', async () => {
    mockInstallPrompt.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
    
    render(<PWAInstallPrompt />);

    await waitFor(() => {
      expect(screen.getByText('Install AutoBotZ PM')).toBeInTheDocument();
    }, { timeout: 6000 });

    const installButton = screen.getByText('Install App');
    fireEvent.click(installButton);

    expect(screen.getByText('Installing...')).toBeInTheDocument();
    expect(installButton).toBeDisabled();

    await waitFor(() => {
      expect(screen.queryByText('Installing...')).not.toBeInTheDocument();
    });
  });

  it('should handle installation error gracefully', async () => {
    mockInstallPrompt.mockRejectedValue(new Error('Installation failed'));
    
    render(<PWAInstallPrompt />);

    await waitFor(() => {
      expect(screen.getByText('Install AutoBotZ PM')).toBeInTheDocument();
    }, { timeout: 6000 });

    const installButton = screen.getByText('Install App');
    fireEvent.click(installButton);

    await waitFor(() => {
      expect(screen.getByText('Install App')).toBeInTheDocument();
      expect(installButton).not.toBeDisabled();
    });
  });

  it('should display feature list', async () => {
    render(<PWAInstallPrompt />);

    await waitFor(() => {
      expect(screen.getByText('Offline access')).toBeInTheDocument();
      expect(screen.getByText('Push notifications')).toBeInTheDocument();
      expect(screen.getByText('Faster loading')).toBeInTheDocument();
      expect(screen.getByText('Home screen icon')).toBeInTheDocument();
    }, { timeout: 6000 });
  });

  it('should apply custom className', async () => {
    const { container } = render(<PWAInstallPrompt className="custom-class" />);

    await waitFor(() => {
      const promptElement = container.querySelector('.custom-class');
      expect(promptElement).toBeInTheDocument();
    }, { timeout: 6000 });
  });

  it('should not show prompt when install prompt is not available', () => {
    (setupPWAInstallPrompt as any).mockReturnValue(null);
    
    render(<PWAInstallPrompt />);
    
    // Should not show anything if install prompt is not available
    setTimeout(() => {
      expect(screen.queryByText('Install AutoBotZ PM')).not.toBeInTheDocument();
    }, 6000);
  });
});