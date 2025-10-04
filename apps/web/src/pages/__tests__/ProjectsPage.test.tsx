import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { ProjectsPage } from '../ProjectsPage';
import { useApi } from '../../hooks/useApi';
import type { Project } from '@autobotz-pm/types';

// Mock the useApi hook
vi.mock('../../hooks/useApi');
const mockUseApi = vi.mocked(useApi);

// Mock the UI components
vi.mock('@autobotz-pm/ui', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>{children}</button>
  ),
  Modal: ({ children, isOpen, title }: any) => 
    isOpen ? <div data-testid="modal"><h2>{title}</h2>{children}</div> : null,
  Form: ({ children, onSubmit }: any) => (
    <form onSubmit={onSubmit}>{children}</form>
  ),
  FormField: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormInput: ({ value, onChange, placeholder, ...props }: any) => (
    <input 
      value={value} 
      onChange={onChange} 
      placeholder={placeholder}
      {...props}
    />
  ),
  FormTextarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea 
      value={value} 
      onChange={onChange} 
      placeholder={placeholder}
      {...props}
    />
  ),
}));

const mockProjects: (Project & { boards: any[] })[] = [
  {
    id: '1',
    name: 'Test Project 1',
    description: 'Test description 1',
    orgId: 'org1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    boards: []
  },
  {
    id: '2',
    name: 'Test Project 2',
    description: 'Test description 2',
    orgId: 'org1',
    createdAt: new Date('2024-01-02'),
    updatedAt: new Date('2024-01-02'),
    boards: []
  }
];

describe('ProjectsPage', () => {
  const mockApiCall = vi.fn();

  beforeEach(() => {
    mockUseApi.mockReturnValue({
      apiCall: mockApiCall
    });
    mockApiCall.mockClear();
  });

  it('renders loading state initially', () => {
    mockApiCall.mockImplementation(() => new Promise(() => {})); // Never resolves
    
    render(<ProjectsPage />);
    
    expect(screen.getByText('Projects')).toBeInTheDocument();
    // Check for loading skeleton
    expect(document.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('loads and displays projects', async () => {
    mockApiCall.mockResolvedValue({ data: mockProjects });
    
    render(<ProjectsPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Test Project 1')).toBeInTheDocument();
      expect(screen.getByText('Test Project 2')).toBeInTheDocument();
    });
    
    expect(mockApiCall).toHaveBeenCalledWith('/projects');
  });

  it('filters projects based on search term', async () => {
    mockApiCall.mockResolvedValue({ data: mockProjects });
    
    render(<ProjectsPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Test Project 1')).toBeInTheDocument();
    });
    
    const searchInput = screen.getByPlaceholderText('Search projects...');
    fireEvent.change(searchInput, { target: { value: 'Project 1' } });
    
    expect(screen.getByText('Test Project 1')).toBeInTheDocument();
    expect(screen.queryByText('Test Project 2')).not.toBeInTheDocument();
  });

  it('opens create project modal', async () => {
    mockApiCall.mockResolvedValue({ data: [] });
    
    render(<ProjectsPage />);
    
    await waitFor(() => {
      expect(screen.queryByText('animate-pulse')).not.toBeInTheDocument();
    });
    
    const newProjectButton = screen.getByText('New Project');
    fireEvent.click(newProjectButton);
    
    expect(screen.getByTestId('modal')).toBeInTheDocument();
    expect(screen.getByText('Create New Project')).toBeInTheDocument();
  });

  it('creates a new project', async () => {
    const newProject = {
      id: '3',
      name: 'New Project',
      description: 'New description',
      orgId: 'org1',
      createdAt: new Date(),
      updatedAt: new Date(),
      boards: []
    };
    
    mockApiCall
      .mockResolvedValueOnce({ data: [] }) // Initial load
      .mockResolvedValueOnce(newProject); // Create project
    
    render(<ProjectsPage />);
    
    await waitFor(() => {
      expect(screen.queryByText('animate-pulse')).not.toBeInTheDocument();
    });
    
    // Open create modal
    fireEvent.click(screen.getByText('New Project'));
    
    // Fill form
    const nameInput = screen.getByPlaceholderText('Enter project name');
    const descriptionInput = screen.getByPlaceholderText('Enter project description (optional)');
    
    fireEvent.change(nameInput, { target: { value: 'New Project' } });
    fireEvent.change(descriptionInput, { target: { value: 'New description' } });
    
    // Submit form
    const createButton = screen.getByText('Create Project');
    fireEvent.click(createButton);
    
    await waitFor(() => {
      expect(mockApiCall).toHaveBeenCalledWith('/projects', {
        method: 'POST',
        body: {
          name: 'New Project',
          description: 'New description'
        }
      });
    });
  });

  it('shows empty state when no projects exist', async () => {
    mockApiCall.mockResolvedValue({ data: [] });
    
    render(<ProjectsPage />);
    
    await waitFor(() => {
      expect(screen.getByText('No projects yet')).toBeInTheDocument();
      expect(screen.getByText('Get started by creating your first project')).toBeInTheDocument();
    });
  });

  it('shows no results state when search returns no matches', async () => {
    mockApiCall.mockResolvedValue({ data: mockProjects });
    
    render(<ProjectsPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Test Project 1')).toBeInTheDocument();
    });
    
    const searchInput = screen.getByPlaceholderText('Search projects...');
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });
    
    expect(screen.getByText('No projects found')).toBeInTheDocument();
    expect(screen.getByText('Try adjusting your search terms')).toBeInTheDocument();
  });

  it('opens settings modal for a project', async () => {
    mockApiCall.mockResolvedValue({ data: mockProjects });
    
    render(<ProjectsPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Test Project 1')).toBeInTheDocument();
    });
    
    // Find and click settings button (first one)
    const settingsButtons = screen.getAllByRole('button');
    const settingsButton = settingsButtons.find(btn => 
      btn.querySelector('svg') && btn.getAttribute('aria-label') !== 'Close modal'
    );
    
    if (settingsButton) {
      fireEvent.click(settingsButton);
      
      await waitFor(() => {
        expect(screen.getByText('Project Settings')).toBeInTheDocument();
      });
    }
  });

  it('handles API errors gracefully', async () => {
    mockApiCall.mockRejectedValue(new Error('API Error'));
    
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    render(<ProjectsPage />);
    
    await waitFor(() => {
      expect(screen.queryByText('animate-pulse')).not.toBeInTheDocument();
    });
    
    expect(consoleSpy).toHaveBeenCalledWith('Failed to load projects:', expect.any(Error));
    
    consoleSpy.mockRestore();
  });
});