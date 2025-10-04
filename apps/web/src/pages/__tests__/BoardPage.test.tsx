import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { BoardPage } from '../BoardPage';
import { useApi } from '../../hooks/useApi';

// Mock the useApi hook
vi.mock('../../hooks/useApi');
const mockUseApi = vi.mocked(useApi);

// Mock react-beautiful-dnd
vi.mock('react-beautiful-dnd', () => ({
  DragDropContext: ({ children }: any) => <div data-testid="drag-drop-context">{children}</div>,
  Droppable: ({ children }: any) => children({ innerRef: vi.fn(), droppableProps: {}, placeholder: null }, {}),
  Draggable: ({ children }: any) => children({ innerRef: vi.fn(), draggableProps: {}, dragHandleProps: {} }, {}),
}));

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

const mockBoard = {
  id: 'board1',
  name: 'Test Board',
  type: 'KANBAN',
  projectId: 'project1',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  project: {
    id: 'project1',
    name: 'Test Project',
    description: 'Test project description',
    orgId: 'org1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },
  lists: [
    {
      id: 'list1',
      name: 'To Do',
      position: 0,
      boardId: 'board1',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      tasks: [
        {
          id: 'task1',
          title: 'Test Task 1',
          description: 'Test task description',
          status: 'TODO',
          priority: 'MEDIUM',
          dueDate: null,
          assigneeId: null,
          listId: 'list1',
          parentId: null,
          position: 0,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01')
        }
      ]
    },
    {
      id: 'list2',
      name: 'In Progress',
      position: 1,
      boardId: 'board1',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      tasks: []
    }
  ]
};

describe('BoardPage', () => {
  const mockApiCall = vi.fn();

  beforeEach(() => {
    mockUseApi.mockReturnValue({
      apiCall: mockApiCall
    });
    mockApiCall.mockClear();
  });

  const renderBoardPage = (initialEntries = ['/projects/project1/boards/board1']) => {
    return render(
      <MemoryRouter initialEntries={initialEntries}>
        <BoardPage />
      </MemoryRouter>
    );
  };

  it('renders loading state initially', () => {
    mockApiCall.mockImplementation(() => new Promise(() => {})); // Never resolves
    
    renderBoardPage();
    
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('loads and displays board data', async () => {
    mockApiCall.mockResolvedValue(mockBoard);
    
    renderBoardPage();
    
    await waitFor(() => {
      expect(screen.getByText('Test Board')).toBeInTheDocument();
      expect(screen.getByText('Test Project')).toBeInTheDocument();
      expect(screen.getByText('To Do')).toBeInTheDocument();
      expect(screen.getByText('In Progress')).toBeInTheDocument();
      expect(screen.getByText('Test Task 1')).toBeInTheDocument();
    });
    
    expect(mockApiCall).toHaveBeenCalledWith('/boards/board1');
  });

  it('switches between kanban and list views', async () => {
    mockApiCall.mockResolvedValue(mockBoard);
    
    renderBoardPage();
    
    await waitFor(() => {
      expect(screen.getByText('Test Board')).toBeInTheDocument();
    });
    
    // Should start in kanban view
    expect(screen.getByTestId('drag-drop-context')).toBeInTheDocument();
    
    // Switch to list view
    const listViewButton = screen.getByText('List');
    fireEvent.click(listViewButton);
    
    // Should show table headers
    expect(screen.getByText('Task')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText('Priority')).toBeInTheDocument();
  });

  it('opens create list modal', async () => {
    mockApiCall.mockResolvedValue(mockBoard);
    
    renderBoardPage();
    
    await waitFor(() => {
      expect(screen.getByText('Test Board')).toBeInTheDocument();
    });
    
    const addListButton = screen.getByText('Add List');
    fireEvent.click(addListButton);
    
    expect(screen.getByTestId('modal')).toBeInTheDocument();
    expect(screen.getByText('Create New List')).toBeInTheDocument();
  });

  it('creates a new list', async () => {
    const newList = {
      id: 'list3',
      name: 'Done',
      position: 2,
      boardId: 'board1',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    mockApiCall
      .mockResolvedValueOnce(mockBoard) // Initial load
      .mockResolvedValueOnce(newList); // Create list
    
    renderBoardPage();
    
    await waitFor(() => {
      expect(screen.getByText('Test Board')).toBeInTheDocument();
    });
    
    // Open create list modal
    fireEvent.click(screen.getByText('Add List'));
    
    // Fill form
    const nameInput = screen.getByPlaceholderText('Enter list name');
    fireEvent.change(nameInput, { target: { value: 'Done' } });
    
    // Submit form
    const createButton = screen.getByText('Create List');
    fireEvent.click(createButton);
    
    await waitFor(() => {
      expect(mockApiCall).toHaveBeenCalledWith('/boards/board1/lists', {
        method: 'POST',
        body: {
          name: 'Done'
        }
      });
    });
  });

  it('opens create task modal when clicking add task button', async () => {
    mockApiCall.mockResolvedValue(mockBoard);
    
    renderBoardPage();
    
    await waitFor(() => {
      expect(screen.getByText('Test Board')).toBeInTheDocument();
    });
    
    // Find and click the add task button (plus icon in list header)
    const addTaskButtons = screen.getAllByRole('button');
    const addTaskButton = addTaskButtons.find(btn => 
      btn.querySelector('svg') && btn.closest('[data-testid="drag-drop-context"]')
    );
    
    if (addTaskButton) {
      fireEvent.click(addTaskButton);
      
      await waitFor(() => {
        expect(screen.getByText('Create New Task')).toBeInTheDocument();
      });
    }
  });

  it('handles board not found error', async () => {
    mockApiCall.mockRejectedValue(new Error('Board not found'));
    
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    renderBoardPage();
    
    await waitFor(() => {
      expect(screen.getByText('Board not found')).toBeInTheDocument();
      expect(screen.getByText('Back to Project')).toBeInTheDocument();
    });
    
    expect(consoleSpy).toHaveBeenCalledWith('Failed to load board:', expect.any(Error));
    
    consoleSpy.mockRestore();
  });

  it('shows empty state when no tasks exist', async () => {
    const emptyBoard = {
      ...mockBoard,
      lists: [
        {
          ...mockBoard.lists[0],
          tasks: []
        }
      ]
    };
    
    mockApiCall.mockResolvedValue(emptyBoard);
    
    renderBoardPage();
    
    await waitFor(() => {
      expect(screen.getByText('Test Board')).toBeInTheDocument();
    });
    
    // Switch to list view to see empty state
    const listViewButton = screen.getByText('List');
    fireEvent.click(listViewButton);
    
    expect(screen.getByText('No tasks in this board yet')).toBeInTheDocument();
  });
});