/**
 * Collaborative document editor with real-time features
 */
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { documentCollaboration } from '../../collaboration/DocumentCollaboration';
import { presenceManager } from '../../collaboration/PresenceManager';
import { documentVersioning } from '../../collaboration/DocumentVersioning';
import { approvalWorkflow } from '../../collaboration/ApprovalWorkflow';
import { taskLinking } from '../../collaboration/TaskLinking';
import type { 
  PresenceState, 
  Operation, 
  DocumentVersion,
  ChangeProposal,
  TaskSuggestion 
} from '../../collaboration/types';

interface CollaborativeEditorProps {
  documentId: string;
  userId: string;
  userName: string;
  initialContent?: Record<string, any>;
  onContentChange?: (content: Record<string, any>) => void;
}

export const CollaborativeEditor: React.FC<CollaborativeEditorProps> = ({
  documentId,
  userId,
  userName,
  initialContent = {},
  onContentChange
}) => {
  const [content, setContent] = useState(initialContent);
  const [isConnected, setIsConnected] = useState(false);
  const [collaborators, setCollaborators] = useState<PresenceState[]>([]);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [proposals, setProposals] = useState<ChangeProposal[]>([]);
  const [taskSuggestions, setTaskSuggestions] = useState<TaskSuggestion[]>([]);
  const [selectedSection, setSelectedSection] = useState<string>('');
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showProposals, setShowProposals] = useState(false);
  const [showTaskSuggestions, setShowTaskSuggestions] = useState(false);
  
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const cursorPosition = useRef({ line: 0, column: 0 });

  // Initialize collaboration
  useEffect(() => {
    const initializeCollaboration = async () => {
      try {
        await documentCollaboration.connect(documentId, userId);
        setIsConnected(true);

        // Set initial presence
        presenceManager.updatePresence(userId, {
          userName,
          isActive: true,
          cursor: cursorPosition.current
        });

        // Set up event listeners
        setupEventListeners();
        
        // Load initial data
        loadVersionHistory();
        loadProposals();
        extractTaskSuggestions();
        
      } catch (error) {
        console.error('Failed to initialize collaboration:', error);
      }
    };

    initializeCollaboration();

    return () => {
      documentCollaboration.disconnect();
      presenceManager.removePresence(userId);
    };
  }, [documentId, userId, userName]);

  const setupEventListeners = useCallback(() => {
    // Listen for operations from other users
    documentCollaboration.onOperation((operation: Operation) => {
      if (operation.userId !== userId) {
        applyRemoteOperation(operation);
      }
    });

    // Listen for presence changes
    presenceManager.onPresenceChange((states: PresenceState[]) => {
      setCollaborators(states.filter(s => s.userId !== userId));
    });

    // Listen for proposal updates
    approvalWorkflow.onProposalUpdated((proposal: ChangeProposal) => {
      if (proposal.documentId === documentId) {
        loadProposals();
      }
    });

    // Listen for task suggestions
    taskLinking.onTaskSuggested((suggestions: TaskSuggestion[]) => {
      setTaskSuggestions(suggestions);
    });
  }, [documentId, userId]);

  const applyRemoteOperation = useCallback((operation: Operation) => {
    setContent(prevContent => {
      const newContent = { ...prevContent };
      const sectionId = operation.sectionId || 'main';
      const sectionContent = newContent[sectionId] || '';

      switch (operation.type) {
        case 'insert':
          if (operation.content) {
            const before = sectionContent.slice(0, operation.position);
            const after = sectionContent.slice(operation.position);
            newContent[sectionId] = before + operation.content + after;
          }
          break;
        case 'delete':
          if (operation.length) {
            const before = sectionContent.slice(0, operation.position);
            const after = sectionContent.slice(operation.position + operation.length);
            newContent[sectionId] = before + after;
          }
          break;
      }

      return newContent;
    });
  }, []);

  const handleContentChange = useCallback((sectionId: string, newValue: string) => {
    const oldValue = content[sectionId] || '';
    
    // Create operation for the change
    const operation: Operation = {
      type: 'insert', // Simplified - in practice, you'd detect the actual change type
      position: 0,
      content: newValue,
      sectionId,
      userId,
      timestamp: Date.now()
    };

    // Send operation to other collaborators
    if (isConnected) {
      documentCollaboration.sendOperation(operation);
    }

    // Update local content
    const newContent = { ...content, [sectionId]: newValue };
    setContent(newContent);
    onContentChange?.(newContent);

    // Update cursor position
    updateCursorPosition();
  }, [content, isConnected, userId, onContentChange]);

  const updateCursorPosition = useCallback(() => {
    if (editorRef.current) {
      const textarea = editorRef.current;
      const position = textarea.selectionStart;
      const textBeforeCursor = textarea.value.substring(0, position);
      const lines = textBeforeCursor.split('\n');
      
      cursorPosition.current = {
        line: lines.length,
        column: lines[lines.length - 1].length
      };

      // Update presence
      presenceManager.updatePresence(userId, {
        cursor: cursorPosition.current,
        isActive: true
      });
    }
  }, [userId]);

  const createVersion = useCallback((changeType: 'major' | 'minor' | 'patch' = 'patch') => {
    const version = documentVersioning.createVersion(
      documentId,
      content,
      userId,
      changeType,
      `Version created by ${userName}`
    );
    
    setVersions(prev => [version, ...prev]);
  }, [documentId, content, userId, userName]);

  const loadVersionHistory = useCallback(() => {
    const history = documentVersioning.getVersionHistory(documentId);
    setVersions(history.versions);
  }, [documentId]);

  const loadProposals = useCallback(() => {
    const documentProposals = approvalWorkflow.getProposalsForDocument(documentId);
    setProposals(documentProposals);
  }, [documentId]);

  const extractTaskSuggestions = useCallback(() => {
    const suggestions = taskLinking.extractTaskSuggestions(documentId, content, userId);
    setTaskSuggestions(suggestions);
  }, [documentId, content, userId]);

  const createProposal = useCallback((title: string, description: string) => {
    const proposal = approvalWorkflow.createProposal(
      documentId,
      userId,
      title,
      description,
      [
        {
          sectionId: selectedSection || 'main',
          type: 'modify',
          position: 0,
          oldContent: content[selectedSection] || '',
          newContent: content[selectedSection] || '',
          reason: 'Proposed changes'
        }
      ]
    );
    
    setProposals(prev => [proposal, ...prev]);
  }, [documentId, userId, selectedSection, content]);

  const linkTaskToDocument = useCallback((taskId: string, sectionId: string) => {
    taskLinking.linkTask(
      documentId,
      sectionId,
      0,
      taskId,
      'reference',
      true,
      userId
    );
  }, [documentId, userId]);

  return (
    <div className="collaborative-editor h-full flex flex-col">
      {/* Header with collaboration status */}
      <div className="flex items-center justify-between p-4 border-b bg-gray-50">
        <div className="flex items-center space-x-4">
          <h2 className="text-lg font-semibold">Collaborative Document</h2>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-sm text-gray-600">
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Collaborator avatars */}
          {collaborators.slice(0, 3).map((collaborator) => (
            <div
              key={collaborator.userId}
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium"
              style={{ backgroundColor: collaborator.color }}
              title={collaborator.userName}
            >
              {collaborator.userName.charAt(0).toUpperCase()}
            </div>
          ))}
          {collaborators.length > 3 && (
            <div className="w-8 h-8 rounded-full bg-gray-400 flex items-center justify-center text-white text-sm">
              +{collaborators.length - 3}
            </div>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center space-x-2 p-2 border-b bg-white">
        <button
          onClick={() => createVersion('patch')}
          className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Save Version
        </button>
        <button
          onClick={() => setShowVersionHistory(!showVersionHistory)}
          className="px-3 py-1 text-sm bg-gray-500 text-white rounded hover:bg-gray-600"
        >
          History ({versions.length})
        </button>
        <button
          onClick={() => setShowProposals(!showProposals)}
          className="px-3 py-1 text-sm bg-purple-500 text-white rounded hover:bg-purple-600"
        >
          Proposals ({proposals.length})
        </button>
        <button
          onClick={() => setShowTaskSuggestions(!showTaskSuggestions)}
          className="px-3 py-1 text-sm bg-green-500 text-white rounded hover:bg-green-600"
        >
          Tasks ({taskSuggestions.length})
        </button>
        <button
          onClick={extractTaskSuggestions}
          className="px-3 py-1 text-sm bg-orange-500 text-white rounded hover:bg-orange-600"
        >
          Extract Tasks
        </button>
      </div>

      <div className="flex-1 flex">
        {/* Main editor */}
        <div className="flex-1 p-4">
          {Object.keys(content).length === 0 ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Title</label>
                <input
                  type="text"
                  className="w-full p-2 border rounded"
                  placeholder="Document title..."
                  onChange={(e) => handleContentChange('title', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Content</label>
                <textarea
                  ref={editorRef}
                  className="w-full h-64 p-2 border rounded resize-none"
                  placeholder="Start typing your document content..."
                  onChange={(e) => handleContentChange('main', e.target.value)}
                  onSelect={updateCursorPosition}
                  onKeyUp={updateCursorPosition}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {Object.entries(content).map(([sectionId, sectionContent]) => (
                <div key={sectionId}>
                  <label className="block text-sm font-medium mb-2 capitalize">
                    {sectionId}
                  </label>
                  <textarea
                    className="w-full h-32 p-2 border rounded resize-none"
                    value={sectionContent as string}
                    onChange={(e) => handleContentChange(sectionId, e.target.value)}
                    onFocus={() => setSelectedSection(sectionId)}
                    onSelect={updateCursorPosition}
                    onKeyUp={updateCursorPosition}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar panels */}
        <div className="w-80 border-l bg-gray-50">
          {/* Version History */}
          {showVersionHistory && (
            <div className="p-4 border-b">
              <h3 className="font-medium mb-2">Version History</h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {versions.map((version) => (
                  <div key={version.id} className="p-2 bg-white rounded text-sm">
                    <div className="font-medium">v{version.version}</div>
                    <div className="text-gray-600">{version.changes}</div>
                    <div className="text-xs text-gray-500">
                      {new Date(version.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Proposals */}
          {showProposals && (
            <div className="p-4 border-b">
              <h3 className="font-medium mb-2">Change Proposals</h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {proposals.map((proposal) => (
                  <div key={proposal.id} className="p-2 bg-white rounded text-sm">
                    <div className="font-medium">{proposal.title}</div>
                    <div className="text-gray-600">{proposal.description}</div>
                    <div className={`text-xs px-2 py-1 rounded inline-block mt-1 ${
                      proposal.status === 'approved' ? 'bg-green-100 text-green-800' :
                      proposal.status === 'rejected' ? 'bg-red-100 text-red-800' :
                      proposal.status === 'merged' ? 'bg-blue-100 text-blue-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {proposal.status}
                    </div>
                  </div>
                ))}
              </div>
              <button
                onClick={() => createProposal('New Proposal', 'Proposed changes')}
                className="w-full mt-2 px-3 py-1 text-sm bg-purple-500 text-white rounded hover:bg-purple-600"
              >
                Create Proposal
              </button>
            </div>
          )}

          {/* Task Suggestions */}
          {showTaskSuggestions && (
            <div className="p-4">
              <h3 className="font-medium mb-2">Task Suggestions</h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {taskSuggestions.map((suggestion) => (
                  <div key={suggestion.id} className="p-2 bg-white rounded text-sm">
                    <div className="font-medium">{suggestion.title}</div>
                    <div className="text-gray-600">{suggestion.description}</div>
                    <div className={`text-xs px-2 py-1 rounded inline-block mt-1 ${
                      suggestion.priority === 'high' ? 'bg-red-100 text-red-800' :
                      suggestion.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {suggestion.priority}
                    </div>
                    <button
                      onClick={() => linkTaskToDocument(`task-${suggestion.id}`, suggestion.context.sectionId)}
                      className="w-full mt-1 px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
                    >
                      Link to Document
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CollaborativeEditor;