/**
 * Offline Indicator Tests
 * Tests for offline status indicator component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import OfflineIndicator from '../OfflineIndicator';

// Mock offline storage
const mockOfflineSyncManager = {
  syncOfflineData: vi.fn(),
  storage: {
    getUnsyncedActions: vi.fn(() => Promise.resolve([])),
  },
};

vi.mock('../../utils/offlineStorage', () => ({
  offlineSyncManager: mockOfflineSyncManager,
}));

// Mock navigator.onLine
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: true,
});

describe('OfflineIndicator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigator.onLine = true;
    mockOfflineSyncManager.storage.getUnsyncedActions.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should show online status when connected', async () => {
    render(<OfflineIndicator />);
    
    const statusButton = screen.getByRole('button');
    expect(statusButton).toHaveClass('bg-green-500');
    
    fireEvent.click(statusButton);
    
    await waitFor(() => {
      expect(screen.getByText('Online')).toBeInTheDocument();
    });
  });

  it('should show offline status when disconnected', async () => {
    navigator.onLine = false;
    
    render(<OfflineIndicator />);
    
    const statusButton = screen.getByRole('button');
    expect(statusButton).toHaveClass('bg-red-500');
    
    fireEvent.click(statusButton);
    
    await waitFor(() => {
      expect(screen.getByText('Offline')).toBeInTheDocument();
    });
  });

  it('should show pending actions count', async () => {
    const pendingActions = [
      { id: '1', type: 'task', action: 'create' },
      { id: '2', type: 'task', action: 'update' },
    ];
    mockOfflineSyncManager.storage.getUnsyncedActions.mockResolvedValue(pendingActions);
    
    render(<OfflineIndicator />);
    
    await waitFor(() => {
      const statusButton = screen.getByRole('button');
      expect(statusButton).toHaveClass('bg-orange-500');
    });
    
    const statusButton = screen.getByRole('button');
    fireEvent.click(statusButton);
    
    await waitFor(() => {
      expect(screen.getByText('2 pending')).toBeInTheDocument();
    });
  });

  it('should show syncing status', async () => {
    mockOfflineSyncManager.syncOfflineData.mockImplementation(() => 
      new Promise(resolve => setTimeout(resolve, 100))
    );
    
    render(<OfflineIndicator />);
    
    // Trigger sync by going offline then online
    navigator.onLine = false;
    window.dispatchEvent(new Event('offline'));
    
    navigator.onLine = true;
    window.dispatchEvent(new Event('online'));
    
    await waitFor(() => {
      const statusButton = screen.getByRole('button');
      expect(statusButton).toHaveClass('bg-yellow-500');
    });
  });

  it('should handle network status changes', async () => {
    const { rerender } = render(<OfflineIndicator />);
    
    // Initially online
    let statusButton = screen.getByRole('button');
    expect(statusButton).toHaveClass('bg-green-500');
    
    // Go offline
    navigator.onLine = false;
    window.dispatchEvent(new Event('offline'));
    
    await waitFor(() => {
      statusButton = screen.getByRole('button');
      expect(statusButton).toHaveClass('bg-red-500');
    });
    
    // Go back online
    navigator.onLine = true;
    window.dispatchEvent(new Event('online'));
    
    await waitFor(() => {
      statusButton = screen.getByRole('button');
      expect(statusButton).toHaveClass('bg-green-500');
    });
  });

  it('should show details popup when clicked', async () => {
    render(<OfflineIndicator />);
    
    const statusButton = screen.getByRole('button');
    fireEvent.click(statusButton);
    
    await waitFor(() => {
      expect(screen.getByText('Network Status')).toBeInTheDocument();
      expect(screen.getByText('Connection')).toBeInTheDocument();
      expect(screen.getByText('Sync Status')).toBeInTheDocument();
      expect(screen.getByText('Available Offline:')).toBeInTheDocument();
    });
  });

  it('should hide details popup when clicked outside', async () => {
    render(<OfflineIndicator />);
    
    const statusButton = screen.getByRole('button');
    fireEvent.click(statusButton);
    
    await waitFor(() => {
      expect(screen.getByText('Network Status')).toBeInTheDocument();
    });
    
    // Click outside
    const overlay = document.querySelector('.fixed.inset-0');
    if (overlay) {
      fireEvent.click(overlay);
    }
    
    await waitFor(() => {
      expect(screen.queryByText('Network Status')).not.toBeInTheDocument();
    });
  });

  it('should show sync button when there are pending actions', async () => {
    const pendingActions = [{ id: '1', type: 'task', action: 'create' }];
    mockOfflineSyncManager.storage.getUnsyncedActions.mockResolvedValue(pendingActions);
    
    render(<OfflineIndicator />);
    
    await waitFor(() => {
      const statusButton = screen.getByRole('button');
      fireEvent.click(statusButton);
    });
    
    await waitFor(() => {
      expect(screen.getByText('Sync Now')).toBeInTheDocument();
    });
  });

  it('should trigger manual sync when sync button is clicked', async () => {
    const pendingActions = [{ id: '1', type: 'task', action: 'create' }];
    mockOfflineSyncManager.storage.getUnsyncedActions.mockResolvedValue(pendingActions);
    
    render(<OfflineIndicator />);
    
    await waitFor(() => {
      const statusButton = screen.getByRole('button');
      fireEvent.click(statusButton);
    });
    
    await waitFor(() => {
      const syncButton = screen.getByText('Sync Now');
      fireEvent.click(syncButton);
    });
    
    expect(mockOfflineSyncManager.syncOfflineData).toHaveBeenCalled();
  });

  it('should show offline capabilities list', async () => {
    render(<OfflineIndicator />);
    
    const statusButton = screen.getByRole('button');
    fireEvent.click(statusButton);
    
    await waitFor(() => {
      expect(screen.getByText('View projects')).toBeInTheDocument();
      expect(screen.getByText('Edit tasks')).toBeInTheDocument();
      expect(screen.getByText('Create comments')).toBeInTheDocument();
      expect(screen.getByText('Edit documents')).toBeInTheDocument();
    });
  });

  it('should show offline message when disconnected', async () => {
    navigator.onLine = false;
    
    render(<OfflineIndicator />);
    
    const statusButton = screen.getByRole('button');
    fireEvent.click(statusButton);
    
    await waitFor(() => {
      expect(screen.getByText(/You're working offline/)).toBeInTheDocument();
    });
  });

  it('should apply custom className', () => {
    const { container } = render(<OfflineIndicator className="custom-class" />);
    
    const indicatorElement = container.querySelector('.custom-class');
    expect(indicatorElement).toBeInTheDocument();
  });

  it('should show mobile-friendly status on small screens', () => {
    render(<OfflineIndicator />);
    
    // The component should show a dot instead of text on mobile
    const statusButton = screen.getByRole('button');
    const hiddenText = statusButton.querySelector('.hidden.sm\\:inline');
    const mobileIndicator = statusButton.querySelector('.sm\\:hidden');
    
    expect(hiddenText).toBeInTheDocument();
    expect(mobileIndicator).toBeInTheDocument();
  });
});