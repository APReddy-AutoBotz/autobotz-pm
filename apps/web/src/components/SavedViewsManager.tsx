import React, { useState } from 'react';
import { 
  BookmarkIcon, 
  Plus, 
  Edit, 
  Trash2, 
  Share, 
  Eye,
  MoreHorizontal,
  X
} from 'lucide-react';
import { Button, Modal, Form, FormField, FormLabel, FormInput } from '@autobotz-pm/ui';
import { ConfirmDialog } from './ui';
import { useSavedViews, type SavedView, type UpdateSavedViewData } from '../hooks/useSavedViews';
import type { TaskFilter } from '@autobotz-pm/types';

interface SavedViewsManagerProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyView: (view: SavedView) => void;
  currentFilters?: TaskFilter;
}

export const SavedViewsManager: React.FC<SavedViewsManagerProps> = ({
  isOpen,
  onClose,
  onApplyView,
  currentFilters
}) => {
  const { views, loading, error, updateView, deleteView, createView } = useSavedViews();
  const [editingView, setEditingView] = useState<SavedView | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [expandedView, setExpandedView] = useState<string | null>(null);
  
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    isShared: false
  });

  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    isShared: false
  });

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    variant?: 'danger' | 'warning' | 'default';
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  // Start editing a view
  const startEdit = (view: SavedView) => {
    setEditingView(view);
    setEditForm({
      name: view.name,
      description: view.description || '',
      isShared: view.isShared
    });
  };

  // Cancel editing
  const cancelEdit = () => {
    setEditingView(null);
    setEditForm({ name: '', description: '', isShared: false });
  };

  // Save view changes
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingView) return;

    try {
      const updateData: UpdateSavedViewData = {
        name: editForm.name.trim(),
        description: editForm.description.trim() || undefined,
        isShared: editForm.isShared
      };

      await updateView(editingView.id, updateData);
      cancelEdit();
    } catch (error) {
      console.error('Failed to update view:', error);
    }
  };

  // Delete a view
  const handleDelete = (view: SavedView) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Saved View',
      message: `Are you sure you want to delete "${view.name}"? This action cannot be undone.`,
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteView(view.id);
          setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        } catch (error) {
          console.error('Failed to delete view:', error);
        }
      }
    });
  };

  // Create new view from current filters
  const handleCreateFromFilters = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFilters) return;

    try {
      await createView({
        name: createForm.name.trim(),
        description: createForm.description.trim() || undefined,
        filters: currentFilters,
        isShared: createForm.isShared
      });
      
      setShowCreateDialog(false);
      setCreateForm({ name: '', description: '', isShared: false });
    } catch (error) {
      console.error('Failed to create view:', error);
    }
  };

  // Toggle view details
  const toggleViewDetails = (viewId: string) => {
    setExpandedView(expandedView === viewId ? null : viewId);
  };

  // Format filter summary
  const getFilterSummary = (filters: TaskFilter): string => {
    const parts: string[] = [];
    
    if (filters.status) parts.push(`Status: ${filters.status}`);
    if (filters.priority) parts.push(`Priority: ${filters.priority}`);
    if (filters.assigneeId) parts.push(`Assignee: ${filters.assigneeId === 'unassigned' ? 'Unassigned' : 'Assigned'}`);
    if (filters.search) parts.push(`Search: "${filters.search}"`);
    if (filters.dueDateFrom || filters.dueDateTo) parts.push('Date range');
    if (filters.projectId) parts.push('Project filter');
    if (filters.boardId) parts.push('Board filter');
    if (filters.listId) parts.push('List filter');
    if (filters.customFields && Object.keys(filters.customFields).length > 0) {
      parts.push(`${Object.keys(filters.customFields).length} custom field(s)`);
    }
    if (filters.hasSubtasks) parts.push('Has subtasks');
    if (filters.isSubtask) parts.push('Is subtask');
    
    return parts.length > 0 ? parts.join(', ') : 'No filters';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-black bg-opacity-50" onClick={onClose} />
      
      <div className="absolute right-0 top-0 h-full w-96 bg-white shadow-xl">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <div className="flex items-center space-x-2">
              <BookmarkIcon size={20} className="text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">Saved Views</h2>
            </div>
            <div className="flex items-center space-x-2">
              {currentFilters && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowCreateDialog(true)}
                >
                  <Plus size={16} className="mr-1" />
                  Save Current
                </Button>
              )}
              <Button variant="icon" onClick={onClose}>
                <X size={20} />
              </Button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {loading && (
              <div className="flex items-center justify-center p-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
              </div>
            )}

            {error && (
              <div className="p-4 text-red-600 text-sm bg-red-50 border-b border-red-200">
                {error}
              </div>
            )}

            {!loading && views.length === 0 && (
              <div className="p-8 text-center">
                <BookmarkIcon size={48} className="mx-auto text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No saved views</h3>
                <p className="text-gray-500 mb-4">
                  Create your first saved view by applying filters and saving them.
                </p>
                {currentFilters && (
                  <Button onClick={() => setShowCreateDialog(true)}>
                    <Plus size={16} className="mr-2" />
                    Save Current Filters
                  </Button>
                )}
              </div>
            )}

            {!loading && views.length > 0 && (
              <div className="p-4 space-y-3">
                {views.map((view) => (
                  <div key={view.id} className="border border-gray-200 rounded-lg">
                    <div className="p-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2">
                            <h3 className="font-medium text-gray-900 truncate">
                              {view.name}
                            </h3>
                            {view.isShared && (
                              <Share size={14} className="text-blue-500" title="Shared with team" />
                            )}
                          </div>
                          {view.description && (
                            <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                              {view.description}
                            </p>
                          )}
                          <p className="text-xs text-gray-500 mt-1">
                            {getFilterSummary(view.filters)}
                          </p>
                        </div>
                        
                        <div className="flex items-center space-x-1 ml-2">
                          <Button
                            variant="icon"
                            size="sm"
                            onClick={() => toggleViewDetails(view.id)}
                            title="View details"
                          >
                            <Eye size={14} />
                          </Button>
                          <Button
                            variant="icon"
                            size="sm"
                            onClick={() => startEdit(view)}
                            title="Edit view"
                          >
                            <Edit size={14} />
                          </Button>
                          <Button
                            variant="icon"
                            size="sm"
                            onClick={() => handleDelete(view)}
                            title="Delete view"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <Button
                          size="sm"
                          onClick={() => onApplyView(view)}
                        >
                          Apply View
                        </Button>
                        <span className="text-xs text-gray-500">
                          {new Date(view.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {/* Expanded Details */}
                    {expandedView === view.id && (
                      <div className="border-t border-gray-200 p-3 bg-gray-50">
                        <h4 className="font-medium text-gray-900 mb-2">Filter Details</h4>
                        <div className="space-y-1 text-sm">
                          {view.filters.search && (
                            <div><span className="font-medium">Search:</span> {view.filters.search}</div>
                          )}
                          {view.filters.status && (
                            <div><span className="font-medium">Status:</span> {view.filters.status}</div>
                          )}
                          {view.filters.priority && (
                            <div><span className="font-medium">Priority:</span> {view.filters.priority}</div>
                          )}
                          {view.filters.assigneeId && (
                            <div><span className="font-medium">Assignee:</span> {view.filters.assigneeId}</div>
                          )}
                          {view.filters.dueDateFrom && (
                            <div><span className="font-medium">Due Date From:</span> {new Date(view.filters.dueDateFrom).toLocaleDateString()}</div>
                          )}
                          {view.filters.dueDateTo && (
                            <div><span className="font-medium">Due Date To:</span> {new Date(view.filters.dueDateTo).toLocaleDateString()}</div>
                          )}
                          {view.filters.hasSubtasks && (
                            <div><span className="font-medium">Has Subtasks:</span> Yes</div>
                          )}
                          {view.filters.isSubtask && (
                            <div><span className="font-medium">Is Subtask:</span> Yes</div>
                          )}
                          {view.filters.customFields && Object.keys(view.filters.customFields).length > 0 && (
                            <div>
                              <span className="font-medium">Custom Fields:</span>
                              <ul className="ml-4 mt-1">
                                {Object.entries(view.filters.customFields).map(([fieldId, value]) => (
                                  <li key={fieldId} className="text-xs">
                                    {fieldId}: {value}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit View Modal */}
      {editingView && (
        <Modal
          isOpen={true}
          onClose={cancelEdit}
          title="Edit Saved View"
          size="md"
        >
          <Form onSubmit={handleSaveEdit}>
            <FormField>
              <FormLabel htmlFor="edit-name" required>Name</FormLabel>
              <FormInput
                id="edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm(prev => ({ ...prev, name: e.currentTarget.value }))}
                placeholder="Enter view name"
                required
              />
            </FormField>

            <FormField>
              <FormLabel htmlFor="edit-description">Description</FormLabel>
              <FormInput
                id="edit-description"
                value={editForm.description}
                onChange={(e) => setEditForm(prev => ({ ...prev, description: e.currentTarget.value }))}
                placeholder="Enter description (optional)"
              />
            </FormField>

            <div className="flex items-center mb-4">
              <input
                type="checkbox"
                id="edit-shared"
                checked={editForm.isShared}
                onChange={(e) => setEditForm(prev => ({ ...prev, isShared: e.target.checked }))}
                className="mr-2"
              />
              <label htmlFor="edit-shared" className="text-sm text-gray-700">
                Share with team
              </label>
            </div>

            <div className="flex justify-end space-x-3">
              <Button type="button" variant="secondary" onClick={cancelEdit}>
                Cancel
              </Button>
              <Button type="submit">
                Save Changes
              </Button>
            </div>
          </Form>
        </Modal>
      )}

      {/* Create View Modal */}
      {showCreateDialog && (
        <Modal
          isOpen={true}
          onClose={() => setShowCreateDialog(false)}
          title="Save Current Filters as View"
          size="md"
        >
          <Form onSubmit={handleCreateFromFilters}>
            <FormField>
              <FormLabel htmlFor="create-name" required>Name</FormLabel>
              <FormInput
                id="create-name"
                value={createForm.name}
                onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.currentTarget.value }))}
                placeholder="Enter view name"
                required
              />
            </FormField>

            <FormField>
              <FormLabel htmlFor="create-description">Description</FormLabel>
              <FormInput
                id="create-description"
                value={createForm.description}
                onChange={(e) => setCreateForm(prev => ({ ...prev, description: e.currentTarget.value }))}
                placeholder="Enter description (optional)"
              />
            </FormField>

            <div className="flex items-center mb-4">
              <input
                type="checkbox"
                id="create-shared"
                checked={createForm.isShared}
                onChange={(e) => setCreateForm(prev => ({ ...prev, isShared: e.target.checked }))}
                className="mr-2"
              />
              <label htmlFor="create-shared" className="text-sm text-gray-700">
                Share with team
              </label>
            </div>

            <div className="bg-gray-50 p-3 rounded-lg mb-4">
              <h4 className="font-medium text-gray-900 mb-2">Current Filters</h4>
              <p className="text-sm text-gray-600">
                {currentFilters ? getFilterSummary(currentFilters) : 'No filters applied'}
              </p>
            </div>

            <div className="flex justify-end space-x-3">
              <Button 
                type="button" 
                variant="secondary" 
                onClick={() => setShowCreateDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                Save View
              </Button>
            </div>
          </Form>
        </Modal>
      )}

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        loading={loading}
      />
    </div>
  );
};