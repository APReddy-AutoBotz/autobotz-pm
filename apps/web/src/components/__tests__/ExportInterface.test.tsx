import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ExportInterface } from '../ExportInterface';

// Mock the useApi hook
const mockApiCall = vi.fn();
vi.mock('../../hooks/useApi', () => ({
  useApi: () => ({
    apiCall: mockApiCall
  })
}));

// Mock URL.createObjectURL and related APIs
Object.defineProperty(window, 'URL', {
  value: {
    createObjectURL: vi.fn(() => 'blob:mock-url'),
    revokeObjectURL: vi.fn()
  }
});

// Mock document.createElement and related DOM APIs
const mockAnchorElement = {
  href: '',
  download: '',
  click: vi.fn(),
  remove: vi.fn()
};

Object.defineProperty(document, 'createElement', {
  value: vi.fn((tagName) => {
    if (tagName === 'a') {
      return mockAnchorElement;
    }
    return {};
  })
});

Object.defineProperty(document.body, 'appendChild', {
  value: vi.fn()
});

Object.defineProperty(document.body, 'removeChild', {
  value: vi.fn()
});

const mockProjects = [
  {
    id: 'project1',
    name: 'Project 1',
    boards: [
      { id: 'board1', name: 'Board 1', projectId: 'project1' },
      { id: 'board2', name: 'Board 2', projectId: 'project1' }
    ]
  },
  {
    id: 'project2',
    name: 'Project 2',
    boards: [
      { id: 'board3', name: 'Board 3', projectId: 'project2' }
    ]
  }
];

describe('ExportInterface', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock projects API call
    mockApiCall.mockImplementation((url) => {
      if (url === '/projects') {
        return Promise.resolve({
          ok: true,
          json: async () => mockProjects.map(p => ({ id: p.id, name: p.name }))
        });
      }
      if (url.startsWith('/projects/') && url.endsWith('/boards')) {
        const projectId = url.split('/')[2];
        const project = mockProjects.find(p => p.id === projectId);
        return Promise.resolve({
          ok: true,
          json: async () => project?.boards || []
        });
      }
      return Promise.resolve({ ok: false });
    });
  });

  it('renders export format selection', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Export Format')).toBeInTheDocument();
      expect(screen.getByText('JSON Export')).toBeInTheDocument();
      expect(screen.getByText('CSV Export')).toBeInTheDocument();
    });
  });

  it('renders data inclusion options', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('What to Include')).toBeInTheDocument();
      expect(screen.getByText('Project information')).toBeInTheDocument();
      expect(screen.getByText('Board and list structure')).toBeInTheDocument();
      expect(screen.getByText('Tasks and subtasks')).toBeInTheDocument();
      expect(screen.getByText('Comments and discussions')).toBeInTheDocument();
      expect(screen.getByText('Attachment metadata (file content not included)')).toBeInTheDocument();
    });
  });

  it('loads and displays projects and boards', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Project 1')).toBeInTheDocument();
      expect(screen.getByText('Project 2')).toBeInTheDocument();
      expect(screen.getByText('Board 1')).toBeInTheDocument();
      expect(screen.getByText('Board 2')).toBeInTheDocument();
      expect(screen.getByText('Board 3')).toBeInTheDocument();
    });
    
    expect(mockApiCall).toHaveBeenCalledWith('/projects');
    expect(mockApiCall).toHaveBeenCalledWith('/projects/project1/boards');
    expect(mockApiCall).toHaveBeenCalledWith('/projects/project2/boards');
  });

  it('handles project selection and auto-selects boards', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Project 1')).toBeInTheDocument();
    });
    
    // Select Project 1
    const project1Checkbox = screen.getByRole('checkbox', { name: /Project 1/ });
    fireEvent.click(project1Checkbox);
    
    // Check that Project 1 boards are auto-selected
    const board1Checkbox = screen.getByRole('checkbox', { name: /Board 1/ });
    const board2Checkbox = screen.getByRole('checkbox', { name: /Board 2/ });
    
    expect(project1Checkbox).toBeChecked();
    expect(board1Checkbox).toBeChecked();
    expect(board2Checkbox).toBeChecked();
  });

  it('handles board deselection and project deselection', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Project 1')).toBeInTheDocument();
    });
    
    // Select Project 1 first
    const project1Checkbox = screen.getByRole('checkbox', { name: /Project 1/ });
    fireEvent.click(project1Checkbox);
    
    // Deselect all boards in Project 1
    const board1Checkbox = screen.getByRole('checkbox', { name: /Board 1/ });
    const board2Checkbox = screen.getByRole('checkbox', { name: /Board 2/ });
    
    fireEvent.click(board1Checkbox);
    fireEvent.click(board2Checkbox);
    
    // Project 1 should be deselected
    expect(project1Checkbox).not.toBeChecked();
  });

  it('switches between export formats', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('JSON Export')).toBeInTheDocument();
    });
    
    // Initially JSON should be selected
    const jsonOption = screen.getByText('JSON Export').closest('div');
    const csvOption = screen.getByText('CSV Export').closest('div');
    
    expect(jsonOption).toHaveClass('border-blue-500');
    expect(csvOption).toHaveClass('border-gray-200');
    
    // Click CSV option
    fireEvent.click(csvOption!);
    
    expect(csvOption).toHaveClass('border-blue-500');
    expect(jsonOption).toHaveClass('border-gray-200');
  });

  it('toggles data inclusion options', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Project information')).toBeInTheDocument();
    });
    
    const projectsCheckbox = screen.getByRole('checkbox', { name: /Project information/ });
    const tasksCheckbox = screen.getByRole('checkbox', { name: /Tasks and subtasks/ });
    
    // Initially should be checked
    expect(projectsCheckbox).toBeChecked();
    expect(tasksCheckbox).toBeChecked();
    
    // Uncheck projects
    fireEvent.click(projectsCheckbox);
    expect(projectsCheckbox).not.toBeChecked();
    
    // Uncheck tasks
    fireEvent.click(tasksCheckbox);
    expect(tasksCheckbox).not.toBeChecked();
  });

  it('displays export summary', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Export Summary')).toBeInTheDocument();
      expect(screen.getByText('Format:')).toBeInTheDocument();
      expect(screen.getByText('JSON')).toBeInTheDocument();
      expect(screen.getByText('Projects:')).toBeInTheDocument();
      expect(screen.getByText('All')).toBeInTheDocument();
    });
  });

  it('updates export summary when selections change', async () => {
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Project 1')).toBeInTheDocument();
    });
    
    // Select Project 1
    const project1Checkbox = screen.getByRole('checkbox', { name: /Project 1/ });
    fireEvent.click(project1Checkbox);
    
    // Summary should update
    await waitFor(() => {
      const summarySection = screen.getByText('Export Summary').closest('div');
      expect(summarySection).toHaveTextContent('Projects:1');
      expect(summarySection).toHaveTextContent('Boards:2');
    });
  });

  it('handles successful export', async () => {
    const mockBlob = new Blob(['export data'], { type: 'application/json' });
    
    mockApiCall.mockImplementation((url) => {
      if (url === '/export') {
        return Promise.resolve({
          ok: true,
          headers: {
            get: (name: string) => {
              if (name === 'Content-Disposition') {
                return 'attachment; filename="test_export.json"';
              }
              return null;
            }
          },
          blob: async () => mockBlob
        });
      }
      // Default project/board loading behavior
      if (url === '/projects') {
        return Promise.resolve({
          ok: true,
          json: async () => mockProjects.map(p => ({ id: p.id, name: p.name }))
        });
      }
      if (url.startsWith('/projects/') && url.endsWith('/boards')) {
        const projectId = url.split('/')[2];
        const project = mockProjects.find(p => p.id === projectId);
        return Promise.resolve({
          ok: true,
          json: async () => project?.boards || []
        });
      }
      return Promise.resolve({ ok: false });
    });
    
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Export Data')).toBeInTheDocument();
    });
    
    // Click export button
    const exportButton = screen.getByText('Export Data');
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(screen.getByText('Export completed successfully!')).toBeInTheDocument();
    });
    
    expect(mockApiCall).toHaveBeenCalledWith('/export', {
      method: 'POST',
      body: JSON.stringify({
        options: {
          format: 'json',
          includeProjects: true,
          includeBoards: true,
          includeTasks: true,
          includeComments: true,
          includeAttachments: false
        }
      })
    });
    
    // Check that download was triggered
    expect(mockAnchorElement.download).toBe('test_export.json');
    expect(mockAnchorElement.click).toHaveBeenCalled();
  });

  it('handles export with selected projects and boards', async () => {
    const mockBlob = new Blob(['export data'], { type: 'text/csv' });
    
    mockApiCall.mockImplementation((url) => {
      if (url === '/export') {
        return Promise.resolve({
          ok: true,
          headers: {
            get: (name: string) => {
              if (name === 'Content-Disposition') {
                return 'attachment; filename="test_export.csv"';
              }
              return null;
            }
          },
          blob: async () => mockBlob
        });
      }
      // Default project/board loading behavior
      if (url === '/projects') {
        return Promise.resolve({
          ok: true,
          json: async () => mockProjects.map(p => ({ id: p.id, name: p.name }))
        });
      }
      if (url.startsWith('/projects/') && url.endsWith('/boards')) {
        const projectId = url.split('/')[2];
        const project = mockProjects.find(p => p.id === projectId);
        return Promise.resolve({
          ok: true,
          json: async () => project?.boards || []
        });
      }
      return Promise.resolve({ ok: false });
    });
    
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Project 1')).toBeInTheDocument();
    });
    
    // Switch to CSV format
    const csvOption = screen.getByText('CSV Export').closest('div');
    fireEvent.click(csvOption!);
    
    // Select Project 1
    const project1Checkbox = screen.getByRole('checkbox', { name: /Project 1/ });
    fireEvent.click(project1Checkbox);
    
    // Deselect Board 2
    const board2Checkbox = screen.getByRole('checkbox', { name: /Board 2/ });
    fireEvent.click(board2Checkbox);
    
    // Click export button
    const exportButton = screen.getByText('Export Data');
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(mockApiCall).toHaveBeenCalledWith('/export', {
        method: 'POST',
        body: JSON.stringify({
          options: {
            format: 'csv',
            includeProjects: true,
            includeBoards: true,
            includeTasks: true,
            includeComments: true,
            includeAttachments: false,
            projectIds: ['project1'],
            boardIds: ['board1']
          }
        })
      });
    });
  });

  it('handles export errors', async () => {
    mockApiCall.mockImplementation((url) => {
      if (url === '/export') {
        return Promise.resolve({
          ok: false,
          json: async () => ({
            error: {
              message: 'Export failed due to server error'
            }
          })
        });
      }
      // Default project/board loading behavior
      if (url === '/projects') {
        return Promise.resolve({
          ok: true,
          json: async () => mockProjects.map(p => ({ id: p.id, name: p.name }))
        });
      }
      if (url.startsWith('/projects/') && url.endsWith('/boards')) {
        const projectId = url.split('/')[2];
        const project = mockProjects.find(p => p.id === projectId);
        return Promise.resolve({
          ok: true,
          json: async () => project?.boards || []
        });
      }
      return Promise.resolve({ ok: false });
    });
    
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Export Data')).toBeInTheDocument();
    });
    
    // Click export button
    const exportButton = screen.getByText('Export Data');
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(screen.getByText('Export failed due to server error')).toBeInTheDocument();
    });
  });

  it('shows loading state during export', async () => {
    let resolveExport: (value: any) => void;
    const exportPromise = new Promise(resolve => {
      resolveExport = resolve;
    });
    
    mockApiCall.mockImplementation((url) => {
      if (url === '/export') {
        return exportPromise;
      }
      // Default project/board loading behavior
      if (url === '/projects') {
        return Promise.resolve({
          ok: true,
          json: async () => mockProjects.map(p => ({ id: p.id, name: p.name }))
        });
      }
      if (url.startsWith('/projects/') && url.endsWith('/boards')) {
        const projectId = url.split('/')[2];
        const project = mockProjects.find(p => p.id === projectId);
        return Promise.resolve({
          ok: true,
          json: async () => project?.boards || []
        });
      }
      return Promise.resolve({ ok: false });
    });
    
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('Export Data')).toBeInTheDocument();
    });
    
    // Click export button
    const exportButton = screen.getByText('Export Data');
    fireEvent.click(exportButton);
    
    // Should show loading state
    expect(screen.getByText('Exporting...')).toBeInTheDocument();
    expect(exportButton).toBeDisabled();
    
    // Resolve the export
    resolveExport!({
      ok: true,
      headers: { get: () => 'attachment; filename="test.json"' },
      blob: async () => new Blob(['data'])
    });
    
    await waitFor(() => {
      expect(screen.getByText('Export completed successfully!')).toBeInTheDocument();
    });
  });

  it('handles empty projects list', async () => {
    mockApiCall.mockImplementation((url) => {
      if (url === '/projects') {
        return Promise.resolve({
          ok: true,
          json: async () => []
        });
      }
      return Promise.resolve({ ok: false });
    });
    
    render(<ExportInterface />);
    
    await waitFor(() => {
      expect(screen.getByText('No projects found. Create some projects first to export data.')).toBeInTheDocument();
    });
  });
});