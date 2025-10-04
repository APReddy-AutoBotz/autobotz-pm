import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { TemplatesPage } from '../TemplatesPage';
import { useApi } from '../../hooks/useApi';

// Mock the hooks and components
jest.mock('../../hooks/useApi');
jest.mock('@autobotz-pm/ui', () => ({
  Button: ({ children, onClick, variant, size, disabled }: any) => (
    <button 
      onClick={onClick} 
      disabled={disabled}
      data-variant={variant}
      data-size={size}
      data-testid={`button-${children?.toString().toLowerCase().replace(/\s+/g, '-')}`}
    >
      {children}
    </button>
  ),
  Modal: ({ isOpen, children, title, onClose }: any) => 
    isOpen ? (
      <div data-testid="modal">
        <div>{title}</div>
        <button onClick={onClose}>Close</button>
        {children}
      </div>
    ) : null,
  DataTable: ({ data, columns, loading, emptyMessage }: any) => (
    <div data-testid="data-table">
      {loading ? (
        <div>Loading...</div>
      ) : data.length === 0 ? (
        <div>{emptyMessage}</div>
      ) : (
        <div>
          {data.map((item: any, index: number) => (
            <div key={index} data-testid={`table-row-${index}`}>
              {columns.map((col: any) => (
                <div key={col.key}>
                  {col.render ? col.render(item) : item[col.key]}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  ),
  TemplateBuilder: ({ template, onSave, onCancel }: any) => (
    <div data-testid="template-builder">
      <div>Template Builder</div>
      <div>Template: {template?.name || 'New Template'}</div>
      <button onClick={() => onSave({ name: 'Test Template', sections: [], styling: {} })}>
        Save Template
      </button>
      <button onClick={onCancel}>Cancel</button>
    </div>
  ),
  Form: ({ children, onSubmit }: any) => (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({}); }}>
      {children}
    </form>
  ),
  Drawer: ({ isOpen, children, title, onClose }: any) => 
    isOpen ? (
      <div data-testid="drawer">
        <div>{title}</div>
        <button onClick={onClose}>Close Drawer</button>
        {children}
      </div>
    ) : null,
}));

const mockApi = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
};

const mockUseApi = useApi as jest.MockedFunction<typeof useApi>;

const renderWithRouter = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      {component}
    </BrowserRouter>
  );
};

const mockTemplates = [
  {
    id: '1',
    name: 'Standard PDD Template',
    type: 'PDD',
    structure: { sections: [] },
    styling: { primaryColor: '#1B365D' },
    isDefault: true,
    creator: { name: 'John Doe', email: 'john@example.com' },
    createdAt: '2024-01-01T00:00:00Z',
    documentCount: 5
  },
  {
    id: '2',
    name: 'Business Requirements Template',
    type: 'BRD',
    structure: { sections: [] },
    styling: { primaryColor: '#4A90E2' },
    isDefault: false,
    creator: { name: 'Jane Smith', email: 'jane@example.com' },
    createdAt: '2024-01-02T00:00:00Z',
    documentCount: 3
  }
];

describe('TemplatesPage', () => {
  beforeEach(() => {
    mockUseApi.mockReturnValue({ api: mockApi });
    mockApi.get.mockClear();
    mockApi.post.mockClear();
    mockApi.put.mockClear();
    mockApi.delete.mockClear();
  });

  it('renders loading state initially', async () => {
    mockApi.get.mockImplementation(() => new Promise(() => {})); // Never resolves

    renderWithRouter(<TemplatesPage />);

    expect(screen.getByText('Loading templates...')).toBeInTheDocument();
  });

  it('loads and displays templates', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/templates') {
        return Promise.resolve({ templates: mockTemplates });
      }
      if (url === '/organizations/current') {
        return Promise.resolve({ data: { id: 'org1', name: 'Test Org' } });
      }
      if (url === '/branding') {
        return Promise.resolve({ data: null });
      }
      return Promise.resolve({ data: null });
    });

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Document Templates')).toBeInTheDocument();
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
      expect(screen.getByText('Business Requirements Template')).toBeInTheDocument();
    });

    expect(mockApi.get).toHaveBeenCalledWith('/templates');
    expect(mockApi.get).toHaveBeenCalledWith('/organizations/current');
    expect(mockApi.get).toHaveBeenCalledWith('/branding');
  });

  it('opens create template modal', async () => {
    mockApi.get.mockResolvedValue({ templates: [] });

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByTestId('button-create-template')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('button-create-template'));

    await waitFor(() => {
      expect(screen.getByTestId('modal')).toBeInTheDocument();
      expect(screen.getByText('Create New Template')).toBeInTheDocument();
    });
  });

  it('filters templates by search term', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/templates') {
        return Promise.resolve({ templates: mockTemplates });
      }
      return Promise.resolve({ data: null });
    });

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
      expect(screen.getByText('Business Requirements Template')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Search templates...');
    fireEvent.change(searchInput, { target: { value: 'PDD' } });

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
      expect(screen.queryByText('Business Requirements Template')).not.toBeInTheDocument();
    });
  });

  it('filters templates by type', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/templates') {
        return Promise.resolve({ templates: mockTemplates });
      }
      return Promise.resolve({ data: null });
    });

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
      expect(screen.getByText('Business Requirements Template')).toBeInTheDocument();
    });

    const typeFilter = screen.getByDisplayValue('All Types');
    fireEvent.change(typeFilter, { target: { value: 'PDD' } });

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
      expect(screen.queryByText('Business Requirements Template')).not.toBeInTheDocument();
    });
  });

  it('opens branding modal', async () => {
    mockApi.get.mockResolvedValue({ templates: [] });

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByTestId('button-organization-branding')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('button-organization-branding'));

    await waitFor(() => {
      expect(screen.getByTestId('modal')).toBeInTheDocument();
      expect(screen.getByText('Organization Branding')).toBeInTheDocument();
    });
  });

  it('creates new template', async () => {
    mockApi.get.mockResolvedValue({ templates: [] });
    mockApi.post.mockResolvedValue({
      id: '3',
      name: 'New Template',
      type: 'PRD',
      structure: { sections: [] },
      styling: {},
      isDefault: false
    });

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      fireEvent.click(screen.getByTestId('button-create-template'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('modal')).toBeInTheDocument();
    });

    // Fill form and submit
    const form = screen.getByRole('form');
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith('/templates', expect.any(Object));
    });
  });

  it('opens template builder', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/templates') {
        return Promise.resolve({ templates: mockTemplates });
      }
      return Promise.resolve({ data: null });
    });

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
    });

    // Click edit button for first template
    const editButtons = screen.getAllByText('Edit');
    fireEvent.click(editButtons[0]);

    await waitFor(() => {
      expect(screen.getByTestId('drawer')).toBeInTheDocument();
      expect(screen.getByTestId('template-builder')).toBeInTheDocument();
      expect(screen.getByText('Edit Template: Standard PDD Template')).toBeInTheDocument();
    });
  });

  it('clones template', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/templates') {
        return Promise.resolve({ templates: mockTemplates });
      }
      return Promise.resolve({ data: null });
    });
    mockApi.post.mockResolvedValue({
      id: '3',
      name: 'Standard PDD Template (Copy)',
      type: 'PDD'
    });

    // Mock window.prompt
    const mockPrompt = jest.spyOn(window, 'prompt').mockReturnValue('Standard PDD Template (Copy)');

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
    });

    // Click clone button for first template
    const cloneButtons = screen.getAllByText('Clone');
    fireEvent.click(cloneButtons[0]);

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith('/templates/1/clone', {
        name: 'Standard PDD Template (Copy)'
      });
    });

    mockPrompt.mockRestore();
  });

  it('deletes template with confirmation', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/templates') {
        return Promise.resolve({ templates: mockTemplates });
      }
      return Promise.resolve({ data: null });
    });
    mockApi.delete.mockResolvedValue({});

    // Mock window.confirm
    const mockConfirm = jest.spyOn(window, 'confirm').mockReturnValue(true);

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
    });

    // Click delete button for first template
    const deleteButtons = screen.getAllByText('Delete');
    fireEvent.click(deleteButtons[0]);

    await waitFor(() => {
      expect(mockApi.delete).toHaveBeenCalledWith('/templates/1');
    });

    mockConfirm.mockRestore();
  });

  it('applies branding to template', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/templates') {
        return Promise.resolve({ templates: mockTemplates });
      }
      return Promise.resolve({ data: null });
    });
    mockApi.post.mockResolvedValue({});

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
    });

    // Click apply branding button for first template
    const brandingButtons = screen.getAllByText('Apply Branding');
    fireEvent.click(brandingButtons[0]);

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith('/templates/1/apply-branding');
    });
  });

  it('saves branding settings', async () => {
    mockApi.get.mockResolvedValue({ templates: [] });
    mockApi.put.mockResolvedValue({});

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      fireEvent.click(screen.getByTestId('button-organization-branding'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('modal')).toBeInTheDocument();
    });

    // Click save branding button
    fireEvent.click(screen.getByTestId('button-save-branding'));

    await waitFor(() => {
      expect(mockApi.put).toHaveBeenCalledWith('/branding', expect.any(Object));
    });
  });

  it('handles template builder save', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/templates') {
        return Promise.resolve({ templates: mockTemplates });
      }
      return Promise.resolve({ data: null });
    });
    mockApi.put.mockResolvedValue({});

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Standard PDD Template')).toBeInTheDocument();
    });

    // Open template builder
    const editButtons = screen.getAllByText('Edit');
    fireEvent.click(editButtons[0]);

    await waitFor(() => {
      expect(screen.getByTestId('template-builder')).toBeInTheDocument();
    });

    // Save template
    fireEvent.click(screen.getByText('Save Template'));

    await waitFor(() => {
      expect(mockApi.put).toHaveBeenCalledWith('/templates/1', expect.any(Object));
    });
  });

  it('displays empty state when no templates exist', async () => {
    mockApi.get.mockResolvedValue({ templates: [] });

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('No templates found. Create your first template to get started.')).toBeInTheDocument();
    });
  });

  it('displays error state when API calls fail', async () => {
    mockApi.get.mockRejectedValue(new Error('API Error'));

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load templates')).toBeInTheDocument();
      expect(screen.getByText('Dismiss')).toBeInTheDocument();
    });
  });

  it('dismisses error messages', async () => {
    mockApi.get.mockRejectedValue(new Error('API Error'));

    renderWithRouter(<TemplatesPage />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load templates')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Dismiss'));

    await waitFor(() => {
      expect(screen.queryByText('Failed to load templates')).not.toBeInTheDocument();
    });
  });
});