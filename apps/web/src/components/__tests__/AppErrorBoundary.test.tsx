import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AppErrorBoundary } from '../AppErrorBoundary';

// Mock the flags module
vi.mock('../../config/flags', () => ({
  FLAGS: {
    ENABLE_DEBUG_MODE: true,
    ENABLE_ANALYTICS: false
  }
}));

// Mock component that throws an error
const ThrowError: React.FC<{ shouldThrow?: boolean }> = ({ shouldThrow = true }) => {
  if (shouldThrow) {
    throw new Error('Test error for AppErrorBoundary');
  }
  return <div>No error</div>;
};

// Mock console methods to avoid noise in tests
const originalConsoleError = console.error;
const originalConsoleGroup = console.group;
const originalConsoleGroupEnd = console.groupEnd;
const originalConsoleTable = console.table;

describe('AppErrorBoundary', () => {
  beforeEach(() => {
    console.error = vi.fn();
    console.group = vi.fn();
    console.groupEnd = vi.fn();
    console.table = vi.fn();
  });

  afterEach(() => {
    console.error = originalConsoleError;
    console.group = originalConsoleGroup;
    console.groupEnd = originalConsoleGroupEnd;
    console.table = originalConsoleTable;
  });

  it('renders children when there is no error', () => {
    render(
      <AppErrorBoundary>
        <ThrowError shouldThrow={false} />
      </AppErrorBoundary>
    );

    expect(screen.getByText('No error')).toBeInTheDocument();
  });

  it('renders error fallback UI when child component throws', () => {
    render(
      <AppErrorBoundary>
        <ThrowError />
      </AppErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText(/Our team has been notified/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload Page' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go Home' })).toBeInTheDocument();
  });

  it('shows error ID in the UI', () => {
    render(
      <AppErrorBoundary>
        <ThrowError />
      </AppErrorBoundary>
    );

    expect(screen.getByText(/Error ID:/)).toBeInTheDocument();
  });

  it('logs error details to console in debug mode', () => {
    render(
      <AppErrorBoundary>
        <ThrowError />
      </AppErrorBoundary>
    );

    expect(console.group).toHaveBeenCalledWith(expect.stringContaining('Error Boundary Triggered'));
    expect(console.error).toHaveBeenCalledWith('Error:', expect.any(Error));
    expect(console.error).toHaveBeenCalledWith('Error Info:', expect.any(Object));
    expect(console.table).toHaveBeenCalled();
  });

  it('calls custom onError handler when provided', () => {
    const onError = vi.fn();
    
    render(
      <AppErrorBoundary onError={onError}>
        <ThrowError />
      </AppErrorBoundary>
    );

    expect(onError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        componentStack: expect.any(String)
      })
    );
  });

  it('resets error state when Try Again is clicked', () => {
    const { rerender } = render(
      <AppErrorBoundary>
        <ThrowError />
      </AppErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));

    // Re-render with non-throwing component
    rerender(
      <AppErrorBoundary>
        <ThrowError shouldThrow={false} />
      </AppErrorBoundary>
    );

    expect(screen.getByText('No error')).toBeInTheDocument();
  });

  it('uses custom fallback component when provided', () => {
    const CustomFallback: React.FC<{ error: Error; resetError: () => void }> = ({ error, resetError }) => (
      <div>
        <h1>Custom Error UI</h1>
        <p>Error: {error.message}</p>
        <button onClick={resetError}>Reset</button>
      </div>
    );

    render(
      <AppErrorBoundary fallback={CustomFallback}>
        <ThrowError />
      </AppErrorBoundary>
    );

    expect(screen.getByText('Custom Error UI')).toBeInTheDocument();
    expect(screen.getByText('Error: Test error for AppErrorBoundary')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument();
  });

  it('shows error details in debug mode', () => {
    render(
      <AppErrorBoundary>
        <ThrowError />
      </AppErrorBoundary>
    );

    expect(screen.getByText('Error Details (Development Only)')).toBeInTheDocument();
  });

  it('handles reload page button click', () => {
    // Mock window.location.reload
    const originalReload = window.location.reload;
    window.location.reload = vi.fn();

    render(
      <AppErrorBoundary>
        <ThrowError />
      </AppErrorBoundary>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reload Page' }));

    expect(window.location.reload).toHaveBeenCalled();

    // Restore original method
    window.location.reload = originalReload;
  });

  it('clears storage before reload', () => {
    // Mock storage methods
    const removeItemSpy = vi.spyOn(Storage.prototype, 'removeItem');
    const originalReload = window.location.reload;
    window.location.reload = vi.fn();

    render(
      <AppErrorBoundary>
        <ThrowError />
      </AppErrorBoundary>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reload Page' }));

    expect(removeItemSpy).toHaveBeenCalledWith('app-state');
    expect(removeItemSpy).toHaveBeenCalledWith('temp-data');

    // Restore
    removeItemSpy.mockRestore();
    window.location.reload = originalReload;
  });
});