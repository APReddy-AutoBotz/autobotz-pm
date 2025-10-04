import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskDrawer } from '../TaskDrawer';
import type { TaskData, User, CustomField } from '../TaskDrawer';

// Mock data
const mockUsers: User[] = [
  { id: '1', name: 'John Doe', email: 'john@example.com' },
  { id: '2', name: 'Jane Smith', email: 'jane@example.com' }
];

const mockCustomFields: CustomField[] = [
  { id: '1', name: 'Story Points', type: 'NUMBER' },
  { id: '2', name: 'Epic', type: 'SELECT', options: ['Epic 1', 'Epic 2'] }
];

const mockTask: TaskData = {
  id: '1',
  title: 'Test Task',
  description: 'Test description',
  status: 'TODO',
  priority: 'MEDIUM',
  dueDate: new Date('2024-02-15'),
  assigneeId: '1',
  assignee: mockUsers[0]!,
  subtasks: [
    { id: 'sub1', title: 'Subtask 1', completed: false, position: 0 },
    { id: 'sub2', title: 'Subtask 2', completed: true, position: 1 }
  ],
  customValues: [
    { id: 'cv1', fieldId: '1', value: '5', field: mockCustomFields[0]! }
  ],
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-02')
};

const defaultProps = {
  isOpen: true,
  onClose: jest.fn(),
  onSave: jest.fn(),
  users: mockUsers,
  customFields: mockCustomFields
};

describe('TaskDrawer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders closed drawer when isOpen is false', () => {
    render(<TaskDrawer {...defaultProps} isOpen={false} />);
    expect(screen.queryByText('Task Details')).not.toBeInTheDocument();
  });

  it('renders loading state', () => {
    render(<TaskDrawer {...defaultProps} loading={true} />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('renders existing task in view mode', () => {
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    expect(screen.getByText('Task Details')).toBeInTheDocument();
    expect(screen.getByText('Test Task')).toBeInTheDocument();
    expect(screen.getByText('Test description')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Edit')).toBeInTheDocument();
  });

  it('renders new task in edit mode', () => {
    render(<TaskDrawer {...defaultProps} task={null} />);
    
    expect(screen.getByText('Create Task')).toBeInTheDocument();
    expect(screen.getByDisplayValue('')).toBeInTheDocument(); // Empty title input
    expect(screen.getByText('Save')).toBeInTheDocument();
  });

  it('switches to edit mode when edit button is clicked', async () => {
    const user = userEvent.setup();
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    const editButton = screen.getByText('Edit');
    await user.click(editButton);
    
    expect(screen.getByText('Cancel')).toBeInTheDocument();
    expect(screen.getByText('Save')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Test Task')).toBeInTheDocument();
  });

  it('cancels edit mode and reverts changes', async () => {
    const user = userEvent.setup();
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    // Enter edit mode
    await user.click(screen.getByText('Edit'));
    
    // Change title
    const titleInput = screen.getByDisplayValue('Test Task');
    await user.clear(titleInput);
    await user.type(titleInput, 'Modified Title');
    
    // Cancel
    await user.click(screen.getByText('Cancel'));
    
    // Should revert to original title
    expect(screen.getByText('Test Task')).toBeInTheDocument();
    expect(screen.getByText('Edit')).toBeInTheDocument();
  });

  it('saves task changes', async () => {
    const user = userEvent.setup();
    const mockOnSave = jest.fn().mockResolvedValue(undefined);
    
    render(<TaskDrawer {...defaultProps} task={mockTask} onSave={mockOnSave} />);
    
    // Enter edit mode
    await user.click(screen.getByText('Edit'));
    
    // Change title
    const titleInput = screen.getByDisplayValue('Test Task');
    await user.clear(titleInput);
    await user.type(titleInput, 'Updated Task');
    
    // Save
    await user.click(screen.getByText('Save'));
    
    await waitFor(() => {
      expect(mockOnSave).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Updated Task'
        })
      );
    });
  });

  it('shows validation error for empty title', async () => {
    const user = userEvent.setup();
    render(<TaskDrawer {...defaultProps} task={null} />);
    
    // Try to save without title
    await user.click(screen.getByText('Save'));
    
    expect(screen.getByText('Title is required')).toBeInTheDocument();
  });

  it('handles subtask operations', async () => {
    const user = userEvent.setup();
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    // Enter edit mode
    await user.click(screen.getByText('Edit'));
    
    // Check that subtasks are displayed
    expect(screen.getByText('Subtask 1')).toBeInTheDocument();
    expect(screen.getByText('Subtask 2')).toBeInTheDocument();
    expect(screen.getByText('(1/2 completed)')).toBeInTheDocument();
    
    // Add new subtask
    const subtaskInput = screen.getByPlaceholderText('Add a subtask');
    await user.type(subtaskInput, 'New Subtask');
    await user.click(screen.getByRole('button', { name: /plus/i }));
    
    expect(screen.getByText('New Subtask')).toBeInTheDocument();
  });

  it('toggles subtask completion', async () => {
    const user = userEvent.setup();
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    // Enter edit mode
    await user.click(screen.getByText('Edit'));
    
    // Find the incomplete subtask checkbox
    const subtaskCheckboxes = screen.getAllByRole('button');
    const incompleteSubtaskCheckbox = subtaskCheckboxes.find(button => 
      button.querySelector('svg')?.classList.contains('text-gray-400')
    );
    
    if (incompleteSubtaskCheckbox) {
      await user.click(incompleteSubtaskCheckbox);
      // Should now show completed state
      expect(screen.getByText('(2/2 completed)')).toBeInTheDocument();
    }
  });

  it('handles custom field changes', async () => {
    const user = userEvent.setup();
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    // Enter edit mode
    await user.click(screen.getByText('Edit'));
    
    // Find and change story points
    const storyPointsInput = screen.getByDisplayValue('5');
    await user.clear(storyPointsInput);
    await user.type(storyPointsInput, '8');
    
    expect(screen.getByDisplayValue('8')).toBeInTheDocument();
  });

  it('calls onDelete when delete button is clicked', async () => {
    const user = userEvent.setup();
    const mockOnDelete = jest.fn().mockResolvedValue(undefined);
    
    render(<TaskDrawer {...defaultProps} task={mockTask} onDelete={mockOnDelete} />);
    
    await user.click(screen.getByText('Delete'));
    
    expect(mockOnDelete).toHaveBeenCalledWith('1');
  });

  it('handles form field changes correctly', async () => {
    const user = userEvent.setup();
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    // Enter edit mode
    await user.click(screen.getByText('Edit'));
    
    // Change status
    const statusSelect = screen.getByDisplayValue('To Do');
    await user.selectOptions(statusSelect, 'IN_PROGRESS');
    expect(screen.getByDisplayValue('In Progress')).toBeInTheDocument();
    
    // Change priority
    const prioritySelect = screen.getByDisplayValue('Medium');
    await user.selectOptions(prioritySelect, 'HIGH');
    expect(screen.getByDisplayValue('High')).toBeInTheDocument();
    
    // Change assignee
    const assigneeSelect = screen.getByDisplayValue('John Doe');
    await user.selectOptions(assigneeSelect, '2');
    expect(screen.getByDisplayValue('Jane Smith')).toBeInTheDocument();
  });

  it('displays task timestamps', () => {
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    expect(screen.getByText(/Created/)).toBeInTheDocument();
    expect(screen.getByText(/Updated/)).toBeInTheDocument();
  });

  it('handles save error gracefully', async () => {
    const user = userEvent.setup();
    const mockOnSave = jest.fn().mockRejectedValue(new Error('Save failed'));
    
    render(<TaskDrawer {...defaultProps} task={mockTask} onSave={mockOnSave} />);
    
    // Enter edit mode and save
    await user.click(screen.getByText('Edit'));
    await user.click(screen.getByText('Save'));
    
    await waitFor(() => {
      expect(screen.getByText('Save failed')).toBeInTheDocument();
    });
  });

  it('closes drawer when onClose is called', () => {
    const mockOnClose = jest.fn();
    render(<TaskDrawer {...defaultProps} onClose={mockOnClose} />);
    
    // Click the X button in the drawer header
    const closeButton = screen.getByLabelText('Close drawer');
    fireEvent.click(closeButton);
    
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('adds subtask on Enter key press', async () => {
    const user = userEvent.setup();
    render(<TaskDrawer {...defaultProps} task={mockTask} />);
    
    // Enter edit mode
    await user.click(screen.getByText('Edit'));
    
    // Type subtask and press Enter
    const subtaskInput = screen.getByPlaceholderText('Add a subtask');
    await user.type(subtaskInput, 'Subtask via Enter{enter}');
    
    expect(screen.getByText('Subtask via Enter')).toBeInTheDocument();
  });

  it('renders different custom field types correctly', () => {
    const customFieldsWithAllTypes: CustomField[] = [
      { id: '1', name: 'Text Field', type: 'TEXT' },
      { id: '2', name: 'Number Field', type: 'NUMBER' },
      { id: '3', name: 'Date Field', type: 'DATE' },
      { id: '4', name: 'Select Field', type: 'SELECT', options: ['Option 1', 'Option 2'] },
      { id: '5', name: 'Multi Select', type: 'MULTI_SELECT', options: ['Tag 1', 'Tag 2'] }
    ];
    
    render(<TaskDrawer {...defaultProps} customFields={customFieldsWithAllTypes} task={mockTask} />);
    
    // Enter edit mode to see form fields
    fireEvent.click(screen.getByText('Edit'));
    
    expect(screen.getByText('Text Field')).toBeInTheDocument();
    expect(screen.getByText('Number Field')).toBeInTheDocument();
    expect(screen.getByText('Date Field')).toBeInTheDocument();
    expect(screen.getByText('Select Field')).toBeInTheDocument();
    expect(screen.getByText('Multi Select')).toBeInTheDocument();
  });
});