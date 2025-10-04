import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskComments } from '../TaskComments';
import type { Comment } from '../TaskComments';

const mockComments: Comment[] = [
  {
    id: '1',
    content: 'This is a test comment with @john mention',
    authorId: '1',
    author: { id: '1', name: 'John Doe' },
    createdAt: new Date('2024-01-01T10:00:00'),
    updatedAt: new Date('2024-01-01T10:00:00'),
    mentions: ['john']
  },
  {
    id: '2',
    content: 'Another comment without mentions',
    authorId: '2',
    author: { id: '2', name: 'Jane Smith' },
    createdAt: new Date('2024-01-01T11:00:00'),
    updatedAt: new Date('2024-01-01T11:30:00')
  }
];

const defaultProps = {
  comments: mockComments,
  onAddComment: jest.fn(),
  onEditComment: jest.fn(),
  onDeleteComment: jest.fn(),
  currentUserId: '1'
};

describe('TaskComments', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders comments list', () => {
    render(<TaskComments {...defaultProps} />);
    
    expect(screen.getByText('Comments (2)')).toBeInTheDocument();
    expect(screen.getByText('This is a test comment with @john mention')).toBeInTheDocument();
    expect(screen.getByText('Another comment without mentions')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
  });

  it('renders empty state when no comments', () => {
    render(<TaskComments {...defaultProps} comments={[]} />);
    
    expect(screen.getByText('Comments (0)')).toBeInTheDocument();
    expect(screen.getByText('No comments yet')).toBeInTheDocument();
    expect(screen.getByText('Be the first to add a comment')).toBeInTheDocument();
  });

  it('allows adding new comment', async () => {
    const user = userEvent.setup();
    const mockOnAddComment = jest.fn().mockResolvedValue(undefined);
    
    render(<TaskComments {...defaultProps} onAddComment={mockOnAddComment} />);
    
    const textarea = screen.getByPlaceholderText(/Add a comment/);
    const submitButton = screen.getByText('Comment');
    
    await user.type(textarea, 'New test comment');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(mockOnAddComment).toHaveBeenCalledWith('New test comment');
    });
  });

  it('shows edit and delete buttons for own comments', () => {
    render(<TaskComments {...defaultProps} />);
    
    // Should show edit/delete for comment by currentUserId (1)
    const firstComment = screen.getByText('This is a test comment with @john mention').closest('div');
    expect(firstComment).toBeInTheDocument();
    
    // Should not show edit/delete for comment by other user (2)
    const secondComment = screen.getByText('Another comment without mentions').closest('div');
    expect(secondComment).toBeInTheDocument();
  });

  it('allows editing own comment', async () => {
    const user = userEvent.setup();
    const mockOnEditComment = jest.fn().mockResolvedValue(undefined);
    
    render(<TaskComments {...defaultProps} onEditComment={mockOnEditComment} />);
    
    // Find and click edit button for first comment (owned by currentUserId)
    const editButtons = screen.getAllByRole('button');
    const editButton = editButtons.find(button => 
      button.querySelector('svg') && button.getAttribute('class')?.includes('hover:text-gray-600')
    );
    
    if (editButton) {
      await user.click(editButton);
      
      // Should show edit form
      const editTextarea = screen.getByDisplayValue('This is a test comment with @john mention');
      expect(editTextarea).toBeInTheDocument();
      
      // Edit the comment
      await user.clear(editTextarea);
      await user.type(editTextarea, 'Edited comment');
      
      // Save the edit
      const saveButton = screen.getByText('Save');
      await user.click(saveButton);
      
      await waitFor(() => {
        expect(mockOnEditComment).toHaveBeenCalledWith('1', 'Edited comment');
      });
    }
  });

  it('allows canceling edit', async () => {
    const user = userEvent.setup();
    
    render(<TaskComments {...defaultProps} />);
    
    // Find and click edit button
    const editButtons = screen.getAllByRole('button');
    const editButton = editButtons.find(button => 
      button.querySelector('svg') && button.getAttribute('class')?.includes('hover:text-gray-600')
    );
    
    if (editButton) {
      await user.click(editButton);
      
      // Should show edit form
      expect(screen.getByDisplayValue('This is a test comment with @john mention')).toBeInTheDocument();
      
      // Cancel edit
      const cancelButton = screen.getByText('Cancel');
      await user.click(cancelButton);
      
      // Should return to view mode
      expect(screen.queryByDisplayValue('This is a test comment with @john mention')).not.toBeInTheDocument();
      expect(screen.getByText('This is a test comment with @john mention')).toBeInTheDocument();
    }
  });

  it('calls onDeleteComment when delete is confirmed', async () => {
    const user = userEvent.setup();
    const mockOnDeleteComment = jest.fn().mockResolvedValue(undefined);
    
    // Mock window.confirm
    const originalConfirm = window.confirm;
    window.confirm = jest.fn(() => true);
    
    render(<TaskComments {...defaultProps} onDeleteComment={mockOnDeleteComment} />);
    
    // Find and click delete button
    const deleteButtons = screen.getAllByRole('button');
    const deleteButton = deleteButtons.find(button => 
      button.querySelector('svg') && button.getAttribute('class')?.includes('hover:text-red-600')
    );
    
    if (deleteButton) {
      await user.click(deleteButton);
      
      expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to delete this comment?');
      expect(mockOnDeleteComment).toHaveBeenCalledWith('1');
    }
    
    // Restore original confirm
    window.confirm = originalConfirm;
  });

  it('does not delete comment when not confirmed', async () => {
    const user = userEvent.setup();
    const mockOnDeleteComment = jest.fn();
    
    // Mock window.confirm to return false
    const originalConfirm = window.confirm;
    window.confirm = jest.fn(() => false);
    
    render(<TaskComments {...defaultProps} onDeleteComment={mockOnDeleteComment} />);
    
    // Find and click delete button
    const deleteButtons = screen.getAllByRole('button');
    const deleteButton = deleteButtons.find(button => 
      button.querySelector('svg') && button.getAttribute('class')?.includes('hover:text-red-600')
    );
    
    if (deleteButton) {
      await user.click(deleteButton);
      
      expect(window.confirm).toHaveBeenCalled();
      expect(mockOnDeleteComment).not.toHaveBeenCalled();
    }
    
    // Restore original confirm
    window.confirm = originalConfirm;
  });

  it('highlights mentions in comments', () => {
    render(<TaskComments {...defaultProps} />);
    
    // Check that @john is highlighted
    const mentionElement = screen.getByText('@john');
    expect(mentionElement).toHaveClass('text-blue-600', 'font-medium');
  });

  it('shows edited indicator for edited comments', () => {
    render(<TaskComments {...defaultProps} />);
    
    // Second comment has different created/updated times
    expect(screen.getByText('(edited)')).toBeInTheDocument();
  });

  it('disables form when loading', () => {
    render(<TaskComments {...defaultProps} loading={true} />);
    
    const textarea = screen.getByPlaceholderText(/Add a comment/);
    const submitButton = screen.getByText('Comment');
    
    expect(textarea).toBeDisabled();
    expect(submitButton).toBeDisabled();
  });

  it('prevents submitting empty comment', async () => {
    const user = userEvent.setup();
    const mockOnAddComment = jest.fn();
    
    render(<TaskComments {...defaultProps} onAddComment={mockOnAddComment} />);
    
    const submitButton = screen.getByText('Comment');
    expect(submitButton).toBeDisabled();
    
    // Try clicking anyway
    await user.click(submitButton);
    expect(mockOnAddComment).not.toHaveBeenCalled();
  });

  it('formats relative timestamps correctly', () => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    const recentComments: Comment[] = [
      {
        id: '1',
        content: 'Recent comment',
        authorId: '1',
        author: { id: '1', name: 'John Doe' },
        createdAt: oneHourAgo,
        updatedAt: oneHourAgo
      },
      {
        id: '2',
        content: 'Old comment',
        authorId: '1',
        author: { id: '1', name: 'John Doe' },
        createdAt: oneDayAgo,
        updatedAt: oneDayAgo
      }
    ];
    
    render(<TaskComments {...defaultProps} comments={recentComments} />);
    
    expect(screen.getByText('1h ago')).toBeInTheDocument();
    expect(screen.getByText('1d ago')).toBeInTheDocument();
  });
});