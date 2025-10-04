import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, ArrowLeft, LayoutGrid, Settings, Trash2, Calendar, Users } from 'lucide-react';
import { Button, Modal, Form, FormField, FormLabel, FormInput, FormSelect } from '@autobotz-pm/ui';
import { PageHeader } from '../components/ui/PageHeader';
import { useApi } from '../hooks/useApi';
import type { Project, Board } from '@autobotz-pm/types';

interface ProjectWithBoards extends Project {
  boards: Board[];
}

export const ProjectDetailPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { apiCall } = useApi();

  const [project, setProject] = useState<ProjectWithBoards | null>(null);
  const [loading, setLoading] = useState(true);
  const [isCreateBoardModalOpen, setIsCreateBoardModalOpen] = useState(false);
  const [deleteConfirmBoard, setDeleteConfirmBoard] = useState<Board | null>(null);

  // Form states
  const [createBoardForm, setCreateBoardForm] = useState({
    name: '',
    type: 'KANBAN'
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Load project with boards
  const loadProject = async () => {
    if (!projectId) return;
    
    try {
      setLoading(true);
      const [projectResponse, boardsResponse] = await Promise.all([
        apiCall(`/projects/${projectId}`),
        apiCall(`/projects/${projectId}/boards`)
      ]);
      
      setProject({
        ...projectResponse,
        boards: boardsResponse.data || []
      });
    } catch (error) {
      console.error('Failed to load project:', error);
      navigate('/projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
  }, [projectId]);

  // Create new board
  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    
    setFormErrors({});
    
    if (!createBoardForm.name.trim()) {
      setFormErrors({ name: 'Board name is required' });
      return;
    }

    try {
      setSubmitting(true);
      const response = await apiCall(`/projects/${projectId}/boards`, {
        method: 'POST',
        body: {
          name: createBoardForm.name.trim(),
          type: createBoardForm.type
        }
      });

      // Add new board to project state
      if (project) {
        setProject({
          ...project,
          boards: [...project.boards, response]
        });
      }

      setCreateBoardForm({ name: '', type: 'KANBAN' });
      setIsCreateBoardModalOpen(false);
    } catch (error) {
      setFormErrors({ submit: error instanceof Error ? error.message : 'Failed to create board' });
    } finally {
      setSubmitting(false);
    }
  };

  // Delete board
  const handleDeleteBoard = async () => {
    if (!deleteConfirmBoard) return;

    try {
      setSubmitting(true);
      await apiCall(`/boards/${deleteConfirmBoard.id}`, {
        method: 'DELETE'
      });

      // Remove board from project state
      if (project) {
        setProject({
          ...project,
          boards: project.boards.filter(b => b.id !== deleteConfirmBoard.id)
        });
      }

      setDeleteConfirmBoard(null);
    } catch (error) {
      console.error('Failed to delete board:', error);
    } finally {
      setSubmitting(false);
    }
  };

  // Navigate to board
  const navigateToBoard = (boardId: string) => {
    navigate(`/projects/${projectId}/boards/${boardId}`);
  };

  if (loading) {
    return (
      <div className="px-4 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-48 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={`project-skeleton-${i}`} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="px-4 py-8">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Project not found</h2>
          <Button onClick={() => navigate('/projects')}>
            Back to Projects
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-8">
      {/* Header */}
      <div className="flex items-center mb-6">
        <Button
          variant="icon"
          onClick={() => navigate('/projects')}
          className="mr-4"
        >
          <ArrowLeft size={20} />
        </Button>
        <div className="flex-1">
          <PageHeader
            title={project.name}
            subtitle={project.description}
            className="p-0"
          />
        </div>
        <Button onClick={() => setIsCreateBoardModalOpen(true)}>
          <Plus size={16} className="mr-2" />
          New Board
        </Button>
      </div>

      {/* Project Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <LayoutGrid size={20} className="text-blue-600 mr-2" />
            <div>
              <p className="text-sm text-gray-600">Boards</p>
              <p className="text-2xl font-semibold text-gray-900">{project.boards.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <Users size={20} className="text-green-600 mr-2" />
            <div>
              <p className="text-sm text-gray-600">Members</p>
              <p className="text-2xl font-semibold text-gray-900">-</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <Calendar size={20} className="text-purple-600 mr-2" />
            <div>
              <p className="text-sm text-gray-600">Created</p>
              <p className="text-sm font-medium text-gray-900">
                {new Date(project.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Boards Grid */}
      {project.boards.length === 0 ? (
        <div className="text-center py-12">
          <LayoutGrid size={48} className="mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No boards yet</h3>
          <p className="text-gray-500 mb-4">
            Create your first board to start organizing tasks
          </p>
          <Button onClick={() => setIsCreateBoardModalOpen(true)}>
            <Plus size={16} className="mr-2" />
            Create Board
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {project.boards.map((board) => (
            <div
              key={board.id}
              className="bg-white rounded-lg border border-gray-200 hover:border-gray-300 transition-colors cursor-pointer"
              onClick={() => navigateToBoard(board.id)}
            >
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 truncate">
                    {board.name}
                  </h3>
                  <div className="flex space-x-1 ml-2">
                    <Button
                      variant="icon"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirmBoard(board);
                      }}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between text-sm text-gray-500">
                  <div className="flex items-center">
                    <LayoutGrid size={14} className="mr-1" />
                    <span>{board.type}</span>
                  </div>
                  <div className="flex items-center">
                    <Calendar size={14} className="mr-1" />
                    <span>{new Date(board.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Board Modal */}
      <Modal
        isOpen={isCreateBoardModalOpen}
        onClose={() => {
          setIsCreateBoardModalOpen(false);
          setCreateBoardForm({ name: '', type: 'KANBAN' });
          setFormErrors({});
        }}
        title="Create New Board"
        size="md"
      >
        <Form onSubmit={handleCreateBoard}>
          <FormField error={formErrors.name}>
            <FormLabel htmlFor="board-name" required>
              Board Name
            </FormLabel>
            <FormInput
              id="board-name"
              value={createBoardForm.name ?? ''}
              onChange={(e) => setCreateBoardForm(prev => ({ ...prev, name: e.currentTarget.value }))}
              placeholder="Enter board name"
              error={!!formErrors.name}
            />
          </FormField>

          <FormField error={formErrors.type}>
            <FormLabel htmlFor="board-type">
              Board Type
            </FormLabel>
            <FormSelect
              id="board-type"
              value={createBoardForm.type ?? ''}
              onChange={(e) => setCreateBoardForm(prev => ({ ...prev, type: e.currentTarget.value }))}
              error={!!formErrors.type}
            >
              <option value="KANBAN">Kanban</option>
              <option value="LIST">List</option>
            </FormSelect>
          </FormField>

          {formErrors.submit && (
            <div className="text-red-600 text-sm">{formErrors.submit}</div>
          )}

          <div className="flex justify-end space-x-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsCreateBoardModalOpen(false);
                setCreateBoardForm({ name: '', type: 'KANBAN' });
                setFormErrors({});
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Board
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteConfirmBoard}
        onClose={() => setDeleteConfirmBoard(null)}
        title="Delete Board"
        size="sm"
      >
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
            <Trash2 className="h-6 w-6 text-red-600" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Delete "{deleteConfirmBoard?.name}"?
          </h3>
          <p className="text-sm text-gray-500 mb-6">
            This action cannot be undone. All lists and tasks in this board will be permanently deleted.
          </p>
          <div className="flex justify-center space-x-3">
            <Button
              variant="secondary"
              onClick={() => setDeleteConfirmBoard(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteBoard}
              loading={submitting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete Board
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};