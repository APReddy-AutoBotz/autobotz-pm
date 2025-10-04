import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterPanel } from '../FilterPanel';
import type { TaskFilter } from '@autobotz-pm/types';

// Mock the UI components
vi.mock('@autobotz-pm/ui', () => ({
  Button: ({ children, onClick, variant, loading, disabled, ...props }: any) => (
    <button 
      onClick={onClick} 
      disabled={disabled || loading}
      data-variant={variant}
      data-loading={loading}
      {...props}
    >
      {loading ? 'Loading...' : children}
    </button>
  ),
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
  ),
  FormSelect: ({ value, onChange, children, ...props }: any) => (
    <select value={value || ''} onChange={onChange} {...props}>
      {children}
    </select>
  ),
  DatePicker: ({ value, onChange, placeholder }: any) => (
    <input
      type="date"
      value={value ? value.toISOString().split('T')[0] : ''}
      onChange={(e) => onChange(e.target.value ? new Date(e.target.value) : undefined)}
      placeholder={placeholder}
    />
  )
}));

describe('FilterPanel', () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    filters: {} as TaskFilter,
    onFiltersChange: vi.fn(),
    onApplyFilters: vi.fn(),
    onClearFilters: vi.fn(),
    users: [
      { id: 'user1', name: 'John Doe', email: 'john@example.com' },
      { id: 'user2', name: 'Jane Smith', email: 'jane@example.com' }
    ],
    customFields: [
      { id: 'field1', name: 'Priority Level', type: 'TEXT' },
      { id: 'field2', name: 'Department', type: 'SELECT' }
    ],
    projects: [
      { id: 'proj1', name: 'Project Alpha' },
      { id: 'proj2', name: 'Project Beta' }
    ],
    boards: [
      { id: 'board1', name: 'Board 1', projectId: 'proj1' },
      { id: 'board2', name: 'Board 2', projectId: 'proj2' }
    ],
    lists: [
      { id: 'list1', name: 'To Do', boardId: 'board1' },
      { id: 'list2', name: 'In Progress', boardId: 'board1' }
    ]
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should not render when closed', () => {
    render(<FilterPanel {...defaultProps} isOpen={false} />);
    expect(screen.queryByText('Filters')).not.toBeInTheDocument();
  });

  it('should render filter panel when open', () => {
    render(<FilterPanel {...defaultProps} />);
    
    expect(screen.getByText('Filters')).toBeInTheDocument();
    expect(screen.getByText('Basic Filters')).toBeInTheDocument();
  });

  it('should call onApplyFilters when apply button is clicked', async () => {
    const user = userEvent.setup();
    render(<FilterPanel {...defaultProps} />);
    
    const applyButton = screen.getByText('Apply Filters');
    await user.click(applyButton);
    
    expect(defaultProps.onApplyFilters).toHaveBeenCalled();
  });

  it('should show loading state', () => {
    render(<FilterPanel {...defaultProps} loading={true} />);
    
    const applyButton = screen.getByText('Loading...');
    expect(applyButton).toBeDisabled();
  });

  it('should handle search filter changes', async () => {
    const user = userEvent.setup();
    render(<FilterPanel {...defaultProps} />);
    
    const searchInput = screen.getByPlaceholderText('Search tasks...');
    await user.type(searchInput, 'test search');
    
    expect(defaultProps.onFiltersChange).toHaveBeenCalledWith({
      search: 'test search'
    });
  });
});