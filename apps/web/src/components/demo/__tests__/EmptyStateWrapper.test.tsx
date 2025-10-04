/**
 * Tests for Empty State Wrapper
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { EmptyStateWrapper, useDemoData } from '../EmptyStateWrapper';
import { DemoModeProvider } from '../DemoModeProvider';
import { FLAGS } from '../../../config/flags';

// Mock the flags
jest.mock('../../../config/flags', () => ({
  FLAGS: {
    DEMO_MODE: false
  }
}));

// Mock fetch
global.fetch = jest.fn();

describe('EmptyStateWrapper', () => {
  const mockOnAction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (fetch as jest.Mock).mockClear();
  });

  const renderWithDemoProvider = (component: React.ReactElement) => {
    return render(
      <DemoModeProvider>
        {component}
      </DemoModeProvider>
    );
  };

  it('should render children when data exists', () => {
    const data = [{ id: '1', name: 'Test Project' }];
    
    renderWithDemoProvider(
      <EmptyStateWrapper data={data} entityType="projects">
        <div data-testid="children">Project List</div>
      </EmptyStateWrapper>
    );
    
    expect(screen.getByTestId('children')).toBeInTheDocument();
    expect(screen.queryByText('No projects yet')).not.toBeInTheDocument();
  });

  it('should render empty state when data is empty', () => {
    const data: any[] = [];
    
    renderWithDemoProvider(
      <EmptyStateWrapper data={data} entityType="projects" onAction={mockOnAction}>
        <div data-testid="children">Project List</div>
      </EmptyStateWrapper>
    );
    
    expect(screen.queryByTestId('children')).not.toBeInTheDocument();
    expect(screen.getByText('No projects yet')).toBeInTheDocument();
    expect(screen.getByText(/Create your first project/)).toBeInTheDocument();
  });

  it('should render empty state when data is null', () => {
    renderWithDemoProvider(
      <EmptyStateWrapper data={null} entityType="tasks" onAction={mockOnAction}>
        <div data-testid="children">Task List</div>
      </EmptyStateWrapper>
    );
    
    expect(screen.queryByTestId('children')).not.toBeInTheDocument();
    expect(screen.getByText('No tasks yet')).toBeInTheDocument();
  });

  it('should use custom title and description when provided', () => {
    renderWithDemoProvider(
      <EmptyStateWrapper 
        data={[]} 
        entityType="projects" 
        title="Custom Title"
        description="Custom description"
        onAction={mockOnAction}
      >
        <div>Content</div>
      </EmptyStateWrapper>
    );
    
    expect(screen.getByText('Custom Title')).toBeInTheDocument();
    expect(screen.getByText('Custom description')).toBeInTheDocument();
  });

  it('should use custom action label when provided', () => {
    renderWithDemoProvider(
      <EmptyStateWrapper 
        data={[]} 
        entityType="projects" 
        actionLabel="Custom Action"
        onAction={mockOnAction}
      >
        <div>Content</div>
      </EmptyStateWrapper>
    );
    
    expect(screen.getByText('Custom Action')).toBeInTheDocument();
  });

  it('should call onAction when create button is clicked', () => {
    renderWithDemoProvider(
      <EmptyStateWrapper data={[]} entityType="projects" onAction={mockOnAction}>
        <div>Content</div>
      </EmptyStateWrapper>
    );
    
    const createButton = screen.getByText('Create Project');
    fireEvent.click(createButton);
    
    expect(mockOnAction).toHaveBeenCalledTimes(1);
  });

  it('should not render create button when showCreateButton is false', () => {
    renderWithDemoProvider(
      <EmptyStateWrapper 
        data={[]} 
        entityType="projects" 
        onAction={mockOnAction}
        showCreateButton={false}
      >
        <div>Content</div>
      </EmptyStateWrapper>
    );
    
    expect(screen.queryByText('Create Project')).not.toBeInTheDocument();
  });

  it('should not render create button when onAction is not provided', () => {
    renderWithDemoProvider(
      <EmptyStateWrapper data={[]} entityType="projects">
        <div>Content</div>
      </EmptyStateWrapper>
    );
    
    expect(screen.queryByText('Create Project')).not.toBeInTheDocument();
  });

  it('should show demo mode message when in demo mode', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    renderWithDemoProvider(
      <EmptyStateWrapper data={[]} entityType="projects">
        <div>Content</div>
      </EmptyStateWrapper>
    );
    
    // Wait for demo mode to be detected
    await screen.findByText(/In demo mode, sample data will appear here/);
    expect(screen.getByText(/This is a demonstration environment/)).toBeInTheDocument();
  });

  describe('Entity Type Configurations', () => {
    const entityTypes = [
      { type: 'projects', title: 'No projects yet', action: 'Create Project' },
      { type: 'tasks', title: 'No tasks yet', action: 'Create Task' },
      { type: 'documents', title: 'No documents yet', action: 'Create Document' },
      { type: 'boards', title: 'No boards yet', action: 'Create Board' },
      { type: 'templates', title: 'No templates yet', action: 'Create Template' },
      { type: 'flows', title: 'No process flows yet', action: 'Create Flow' }
    ] as const;

    entityTypes.forEach(({ type, title, action }) => {
      it(`should render correct empty state for ${type}`, () => {
        renderWithDemoProvider(
          <EmptyStateWrapper data={[]} entityType={type} onAction={mockOnAction}>
            <div>Content</div>
          </EmptyStateWrapper>
        );
        
        expect(screen.getByText(title)).toBeInTheDocument();
        expect(screen.getByText(action)).toBeInTheDocument();
      });
    });
  });

  it('should render appropriate icons for different entity types', () => {
    renderWithDemoProvider(
      <EmptyStateWrapper data={[]} entityType="projects">
        <div>Content</div>
      </EmptyStateWrapper>
    );
    
    // Check that an SVG icon is rendered
    const icon = screen.getByRole('img', { hidden: true });
    expect(icon).toBeInTheDocument();
    expect(icon.tagName).toBe('svg');
  });

  it('should have proper accessibility attributes', () => {
    renderWithDemoProvider(
      <EmptyStateWrapper data={[]} entityType="projects" onAction={mockOnAction}>
        <div>Content</div>
      </EmptyStateWrapper>
    );
    
    const createButton = screen.getByText('Create Project');
    expect(createButton).toHaveAttribute('type', 'button');
    expect(createButton).toHaveClass('inline-flex', 'items-center');
  });
});

describe('useDemoData', () => {
  const renderHook = (data: any, isLoading: boolean, error: Error | null) => {
    const TestComponent = () => {
      const result = useDemoData(data, isLoading, error);
      return (
        <div>
          <div data-testid="display-data">{JSON.stringify(result.displayData)}</div>
          <div data-testid="display-loading">{result.isDisplayLoading.toString()}</div>
          <div data-testid="display-error">{result.displayError?.message || 'null'}</div>
        </div>
      );
    };
    
    return render(
      <DemoModeProvider>
        <TestComponent />
      </DemoModeProvider>
    );
  };

  it('should return original data when not in demo mode', () => {
    (FLAGS as any).DEMO_MODE = false;
    const data = [{ id: '1', name: 'Test' }];
    
    renderHook(data, false, null);
    
    expect(screen.getByTestId('display-data')).toHaveTextContent(JSON.stringify(data));
    expect(screen.getByTestId('display-loading')).toHaveTextContent('false');
    expect(screen.getByTestId('display-error')).toHaveTextContent('null');
  });

  it('should return original error when not in demo mode', () => {
    (FLAGS as any).DEMO_MODE = false;
    const error = new Error('Test error');
    
    renderHook(null, false, error);
    
    expect(screen.getByTestId('display-error')).toHaveTextContent('Test error');
  });

  it('should convert 401 errors to empty data in demo mode', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    const error = new Error('401 Unauthorized');
    
    renderHook(null, false, error);
    
    // Wait for demo mode to be detected
    await screen.findByTestId('display-data');
    
    expect(screen.getByTestId('display-data')).toHaveTextContent('[]');
    expect(screen.getByTestId('display-loading')).toHaveTextContent('false');
    expect(screen.getByTestId('display-error')).toHaveTextContent('null');
  });

  it('should return original data when no error in demo mode', async () => {
    (FLAGS as any).DEMO_MODE = true;
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ demoMode: true })
    });
    
    const data = [{ id: '1', name: 'Test' }];
    
    renderHook(data, false, null);
    
    expect(screen.getByTestId('display-data')).toHaveTextContent(JSON.stringify(data));
    expect(screen.getByTestId('display-loading')).toHaveTextContent('false');
    expect(screen.getByTestId('display-error')).toHaveTextContent('null');
  });

  it('should handle loading state correctly', () => {
    (FLAGS as any).DEMO_MODE = false;
    
    renderHook(null, true, null);
    
    expect(screen.getByTestId('display-loading')).toHaveTextContent('true');
  });

  it('should handle undefined data correctly', () => {
    (FLAGS as any).DEMO_MODE = false;
    
    renderHook(undefined, false, null);
    
    expect(screen.getByTestId('display-data')).toHaveTextContent('null');
  });
});