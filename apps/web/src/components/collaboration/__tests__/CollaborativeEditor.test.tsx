/**
 * Tests for CollaborativeEditor component
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CollaborativeEditor } from '../CollaborativeEditor';
import { documentCollaboration } from '../../../collaboration/DocumentCollaboration';
import { presenceManager } from '../../../collaboration/PresenceManager';
import { documentVersioning } from '../../../collaboration/DocumentVersioning';

// Mock the collaboration modules
vi.mock('../../../collaboration/DocumentCollaboration', () => ({
  documentCollaboration: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    sendOperation: vi.fn(),
    onOperation: vi.fn(),
    getCollaborationStats: vi.fn(() => ({ isConnected: true }))
  }
}));

vi.mock('../../../collaboration/PresenceManager', () => ({
  presenceManager: {
    updatePresence: vi.fn(),
    removePresence: vi.fn(),
    onPresenceChange: vi.fn(),
    getActiveUsers: vi.fn(() => [])
  }
}));

vi.mock('../../../collaboration/DocumentVersioning', () => ({
  documentVersioning: {
    createVersion: vi.fn(),
    getVersionHistory: vi.fn(() => ({ versions: [] }))
  }
}));

vi.mock('../../../collaboration/ApprovalWorkflow', () => ({
  approvalWorkflow: {
    getProposalsForDocument: vi.fn(() => []),
    createProposal: vi.fn(),
    onProposalUpdated: vi.fn()
  }
}));

vi.mock('../../../collaboration/TaskLinking', () => ({
  taskLinking: {
    extractTaskSuggestions: vi.fn(() => []),
    linkTask: vi.fn(),
    onTaskSuggested: vi.fn()
  }
}));

describe('CollaborativeEditor', () => {
  const defaultProps = {
    documentId: 'test-doc-123',
    userId: 'user-1',
    userName: 'Test User',
    initialContent: { title: 'Test Document', main: 'Initial content' }
  };

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock successful connection
    (documentCollaboration.connect as any).mockResolvedValue(undefined);
  });

  describe('Initialization', () => {
    it('should render collaborative editor', async () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      expect(screen.getByText('Collaborative Document')).toBeInTheDocument();
      expect(screen.getByText('Connected')).toBeInTheDocument();
    });

    it('should initialize collaboration on mount', async () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      await waitFor(() => {
        expect(documentCollaboration.connect).toHaveBeenCalledWith(
          defaultProps.documentId,
          defaultProps.userId
        );
      });

      expect(presenceManager.updatePresence).toHaveBeenCalledWith(
        defaultProps.userId,
        expect.objectContaining({
          userName: defaultProps.userName,
          isActive: true
        })
      );
    });

    it('should display initial content', () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      const titleInput = screen.getByDisplayValue('Test Document');
      const contentTextarea = screen.getByDisplayValue('Initial content');
      
      expect(titleInput).toBeInTheDocument();
      expect(contentTextarea).toBeInTheDocument();
    });

    it('should cleanup on unmount', () => {
      const { unmount } = render(<CollaborativeEditor {...defaultProps} />);
      
      unmount();
      
      expect(documentCollaboration.disconnect).toHaveBeenCalled();
      expect(presenceManager.removePresence).toHaveBeenCalledWith(defaultProps.userId);
    });
  });

  describe('Content Editing', () => {
    it('should handle content changes', async () => {
      const onContentChange = vi.fn();
      render(
        <CollaborativeEditor 
          {...defaultProps} 
          onContentChange={onContentChange}
        />
      );

      const titleInput = screen.getByDisplayValue('Test Document');
      fireEvent.change(titleInput, { target: { value: 'Updated Title' } });

      expect(onContentChange).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Updated Title'
        })
      );
    });

    it('should send operations to collaborators', async () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      // Wait for connection
      await waitFor(() => {
        expect(documentCollaboration.connect).toHaveBeenCalled();
      });

      const titleInput = screen.getByDisplayValue('Test Document');
      fireEvent.change(titleInput, { target: { value: 'New Title' } });

      expect(documentCollaboration.sendOperation).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'insert',
          content: 'New Title',
          sectionId: 'title',
          userId: defaultProps.userId
        })
      );
    });

    it('should update cursor position on selection change', async () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      const contentTextarea = screen.getByDisplayValue('Initial content');
      
      // Simulate cursor position change
      Object.defineProperty(contentTextarea, 'selectionStart', {
        value: 5,
        writable: true
      });
      
      fireEvent.keyUp(contentTextarea);

      expect(presenceManager.updatePresence).toHaveBeenCalledWith(
        defaultProps.userId,
        expect.objectContaining({
          cursor: expect.any(Object),
          isActive: true
        })
      );
    });
  });

  describe('Version Management', () => {
    it('should create new version when save button is clicked', async () => {
      (documentVersioning.createVersion as any).mockReturnValue({
        id: 'version-1',
        version: '1.0.1',
        documentId: defaultProps.documentId,
        createdAt: new Date().toISOString()
      });

      render(<CollaborativeEditor {...defaultProps} />);
      
      const saveButton = screen.getByText('Save Version');
      fireEvent.click(saveButton);

      expect(documentVersioning.createVersion).toHaveBeenCalledWith(
        defaultProps.documentId,
        expect.any(Object),
        defaultProps.userId,
        'patch',
        `Version created by ${defaultProps.userName}`
      );
    });

    it('should toggle version history panel', () => {
      (documentVersioning.getVersionHistory as any).mockReturnValue({
        versions: [
          {
            id: 'v1',
            version: '1.0.0',
            changes: 'Initial version',
            createdAt: new Date().toISOString()
          }
        ]
      });

      render(<CollaborativeEditor {...defaultProps} />);
      
      const historyButton = screen.getByText(/History/);
      fireEvent.click(historyButton);

      expect(screen.getByText('Version History')).toBeInTheDocument();
      expect(screen.getByText('v1.0.0')).toBeInTheDocument();
    });
  });

  describe('Collaboration Features', () => {
    it('should display collaborator avatars', () => {
      const mockCollaborators = [
        { userId: 'user-2', userName: 'Alice', color: '#ff0000', isActive: true },
        { userId: 'user-3', userName: 'Bob', color: '#00ff00', isActive: true }
      ];

      // Mock presence manager to return collaborators
      (presenceManager.onPresenceChange as any).mockImplementation((callback: any) => {
        callback(mockCollaborators);
      });

      render(<CollaborativeEditor {...defaultProps} />);

      // Should show first letters of collaborator names
      expect(screen.getByText('A')).toBeInTheDocument();
      expect(screen.getByText('B')).toBeInTheDocument();
    });

    it('should show connection status', () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      expect(screen.getByText('Connected')).toBeInTheDocument();
      
      // Green dot should be present (connected state)
      const statusDot = document.querySelector('.bg-green-500');
      expect(statusDot).toBeInTheDocument();
    });

    it('should handle disconnection gracefully', async () => {
      (documentCollaboration.connect as any).mockRejectedValue(new Error('Connection failed'));

      render(<CollaborativeEditor {...defaultProps} />);
      
      // Should still render but show disconnected state
      await waitFor(() => {
        expect(screen.getByText('Disconnected')).toBeInTheDocument();
      });
    });
  });

  describe('Task Integration', () => {
    it('should extract task suggestions', () => {
      const mockSuggestions = [
        {
          id: 'task-1',
          title: 'Implement authentication',
          description: 'Add user login functionality',
          priority: 'high' as const,
          context: {
            documentId: defaultProps.documentId,
            sectionId: 'main',
            extractedFrom: 'TODO: Implement authentication'
          }
        }
      ];

      const { taskLinking } = require('../../../collaboration/TaskLinking');
      (taskLinking.extractTaskSuggestions as any).mockReturnValue(mockSuggestions);

      render(<CollaborativeEditor {...defaultProps} />);
      
      const extractButton = screen.getByText('Extract Tasks');
      fireEvent.click(extractButton);

      expect(taskLinking.extractTaskSuggestions).toHaveBeenCalledWith(
        defaultProps.documentId,
        expect.any(Object),
        defaultProps.userId
      );
    });

    it('should toggle task suggestions panel', () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      const tasksButton = screen.getByText(/Tasks/);
      fireEvent.click(tasksButton);

      expect(screen.getByText('Task Suggestions')).toBeInTheDocument();
    });
  });

  describe('Proposals Workflow', () => {
    it('should toggle proposals panel', () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      const proposalsButton = screen.getByText(/Proposals/);
      fireEvent.click(proposalsButton);

      expect(screen.getByText('Change Proposals')).toBeInTheDocument();
    });

    it('should create new proposal', () => {
      const { approvalWorkflow } = require('../../../collaboration/ApprovalWorkflow');
      
      render(<CollaborativeEditor {...defaultProps} />);
      
      // Open proposals panel
      const proposalsButton = screen.getByText(/Proposals/);
      fireEvent.click(proposalsButton);

      // Click create proposal button
      const createButton = screen.getByText('Create Proposal');
      fireEvent.click(createButton);

      expect(approvalWorkflow.createProposal).toHaveBeenCalledWith(
        defaultProps.documentId,
        defaultProps.userId,
        'New Proposal',
        'Proposed changes',
        expect.any(Array)
      );
    });
  });

  describe('Error Handling', () => {
    it('should handle collaboration initialization errors', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (documentCollaboration.connect as any).mockRejectedValue(new Error('Network error'));

      render(<CollaborativeEditor {...defaultProps} />);
      
      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalledWith(
          'Failed to initialize collaboration:',
          expect.any(Error)
        );
      });

      consoleSpy.mockRestore();
    });

    it('should render empty state when no initial content', () => {
      render(
        <CollaborativeEditor 
          {...defaultProps} 
          initialContent={{}}
        />
      );
      
      expect(screen.getByPlaceholderText('Document title...')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Start typing your document content...')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper labels for form elements', () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      expect(screen.getByLabelText('Title')).toBeInTheDocument();
      expect(screen.getByLabelText('Main')).toBeInTheDocument();
    });

    it('should have accessible button labels', () => {
      render(<CollaborativeEditor {...defaultProps} />);
      
      expect(screen.getByRole('button', { name: /Save Version/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /History/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Proposals/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Tasks/ })).toBeInTheDocument();
    });

    it('should provide tooltips for collaborator avatars', () => {
      const mockCollaborators = [
        { userId: 'user-2', userName: 'Alice Smith', color: '#ff0000', isActive: true }
      ];

      (presenceManager.onPresenceChange as any).mockImplementation((callback: any) => {
        callback(mockCollaborators);
      });

      render(<CollaborativeEditor {...defaultProps} />);

      const avatar = screen.getByTitle('Alice Smith');
      expect(avatar).toBeInTheDocument();
    });
  });
});