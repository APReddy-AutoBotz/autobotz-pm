import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SavedViewsManager } from '../SavedViewsManager';
import { useSavedViews } from '../../hooks/useSavedViews';

// Mock the useSavedViews hook
vi.mock('../../hooks/useSavedViews');
const mockUseSavedViews = useSavedViews as any;

// Mock the UI components
vi.mock('@autobotz-pm/ui', () => ({
  Button: ({ children, onClick, variant, size, loading, disabled, ...props }: any) => (
    <button 
      onClick={onClick} 
      disabled={disabled || loading}
      data-variant={variant}
      data-size={size}
      data-loading={loading}
      {...props}
    >
      {loading ? 'Loading...' : children}
    </button>
  ),
  Modal: ({ isOpen, onClose, title, children }: any) => 
    isOpen ? (
      <div data-testid="modal">
        <div>{title}</div>
        <button onClick={onClose}>Close</button>
        {children}
      </div>
    ) : null,
  Form: ({ children, onSubmit }: any) => (
    <form onSubmit={onSubmit}>{children}</form>
  ),
  FormField: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children, htmlFor, required }: any) => (
    <label htmlFor={htmlFor}>
      {children}
      {required && ' *'}
    </label>
  ),
  FormInput: ({ value, onChange, placeholder, required, ...props }: any) => (
    <input
      value={value || ''}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      {...props}
    />
  )
}));

describe('SavedViewsManager', () => {
  const mockViews = [
    {
      id: '1',
      name: 'High Priority Tasks',
      description: 'Tasks with high priority',
      filters: { priority: 'HIGH', status: 'TODO' },
      isShared: false,
      createdBy: 'user1',
      createdAt: '2023-01-01T00:00:00Z',
      updatedAt: '2023-01-01T00:00:00Z'
    }
  ];

  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    onApplyView: vi.fn(),
    currentFilters: { status: 'TODO' as const }
  };

  const mockHookReturn = {
    views: mockViews,
    loading: false,
    error: null,
    loadViews: vi.fn(),
    createView: vi.fn(),
    updateView: vi.fn(),
    deleteView: vi.fn(),
    getView: vi.fn(),
    applyView: vi.fn(),
    clearError: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSavedViews.mockReturnValue(mockHookReturn);
  });

  it('should not render when closed', () => {
    render(<SavedViewsManager {...defaultProps} isOpen={false} />);
    expect(screen.queryByText('Saved Views')).not.toBeInTheDocument();
  });

  it('should render saved views when open', () => {
    render(<SavedViewsManager {...defaultProps} />);
    
    expect(screen.getByText('Saved Views')).toBeInTheDocument();
    expect(screen.getByText('High Priority Tasks')).toBeInTheDocument();
  });

  it('should show loading state', () => {
    mockUseSavedViews.mockReturnValue({
      ...mockHookReturn,
      loading: true,
      views: []
    });

    render(<SavedViewsManager {...defaultProps} />);
    
    // Check for loading spinner or loading state
    expect(document.querySelector('[role="status"]')).toBeInTheDocument();
  });

  it('should show empty state when no views exist', () => {
    mockUseSavedViews.mockReturnValue({
      ...mockHookReturn,
      views: []
    });

    render(<SavedViewsManager {...defaultProps} />);
    
    expect(screen.getByText('No saved views')).toBeInTheDocument();
  });

  it('should apply a view when apply button is clicked', async () => {
    const user = userEvent.setup();
    render(<SavedViewsManager {...defaultProps} />);
    
    const applyButton = screen.getByText('Apply View');
    await user.click(applyButton);
    
    expect(defaultProps.onApplyView).toHaveBeenCalledWith(mockViews[0]);
  });
});