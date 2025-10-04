import React, { useState, useEffect } from 'react';
import { 
  Filter, 
  X, 
  Calendar, 
  User, 
  Tag, 
  Search,
  ChevronDown,
  ChevronUp,
  Save,
  Trash2
} from 'lucide-react';
import { Button, Form, FormField, FormLabel, FormInput, FormSelect, DatePicker } from '@autobotz-pm/ui';
import type { TaskFilter, User as UserType, CustomField } from '@autobotz-pm/types';

interface FilterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  filters: TaskFilter;
  onFiltersChange: (filters: TaskFilter) => void;
  onApplyFilters: () => void;
  onClearFilters: () => void;
  onSaveView?: (name: string, description?: string, isShared?: boolean) => void;
  users?: UserType[];
  customFields?: CustomField[];
  projects?: Array<{ id: string; name: string; }>;
  boards?: Array<{ id: string; name: string; projectId: string; }>;
  lists?: Array<{ id: string; name: string; boardId: string; }>;
  loading?: boolean;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  isOpen,
  onClose,
  filters,
  onFiltersChange,
  onApplyFilters,
  onClearFilters,
  onSaveView,
  users = [],
  customFields = [],
  projects = [],
  boards = [],
  lists = [],
  loading = false
}) => {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['basic']));
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveViewForm, setSaveViewForm] = useState({
    name: '',
    description: '',
    isShared: false
  });

  // Toggle section expansion
  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(section)) {
        newSet.delete(section);
      } else {
        newSet.add(section);
      }
      return newSet;
    });
  };

  // Update filter value
  const updateFilter = (key: keyof TaskFilter, value: any) => {
    onFiltersChange({
      ...filters,
      [key]: value
    });
  };

  // Update custom field filter
  const updateCustomFieldFilter = (fieldId: string, value: string) => {
    const customFields = filters.customFields || {};
    if (value) {
      customFields[fieldId] = value;
    } else {
      delete customFields[fieldId];
    }
    
    onFiltersChange({
      ...filters,
      customFields: Object.keys(customFields).length > 0 ? customFields : undefined
    });
  };

  // Handle save view
  const handleSaveView = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSaveView && saveViewForm.name.trim()) {
      onSaveView(
        saveViewForm.name.trim(),
        saveViewForm.description.trim() || undefined,
        saveViewForm.isShared
      );
      setShowSaveDialog(false);
      setSaveViewForm({ name: '', description: '', isShared: false });
    }
  };

  // Check if any filters are active
  const hasActiveFilters = Object.values(filters).some(value => {
    if (value === undefined || value === null || value === '') return false;
    if (typeof value === 'object' && Object.keys(value).length === 0) return false;
    return true;
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-black bg-opacity-50" onClick={onClose} />
      
      <div className="absolute right-0 top-0 h-full w-96 bg-white shadow-xl">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <div className="flex items-center space-x-2">
              <Filter size={20} className="text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">Filters</h2>
            </div>
            <Button variant="icon" onClick={onClose}>
              <X size={20} />
            </Button>
          </div>

          {/* Filter Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Basic Filters */}
            <div className="border border-gray-200 rounded-lg">
              <button
                onClick={() => toggleSection('basic')}
                className="w-full flex items-center justify-between p-3 text-left hover:bg-gray-50"
              >
                <span className="font-medium text-gray-900">Basic Filters</span>
                {expandedSections.has('basic') ? (
                  <ChevronUp size={16} className="text-gray-500" />
                ) : (
                  <ChevronDown size={16} className="text-gray-500" />
                )}
              </button>
              
              {expandedSections.has('basic') && (
                <div className="p-3 border-t border-gray-200 space-y-4">
                  {/* Search */}
                  <FormField>
                    <FormLabel htmlFor="search">
                      <Search size={16} className="inline mr-1" />
                      Search
                    </FormLabel>
                    <FormInput
                      id="search"
                      value={filters.search || ''}
                      onChange={(value) => updateFilter('search', value)}
                      placeholder="Search tasks..."
                      preventFocusLoss={true}
                      debugMode={process.env.NODE_ENV === 'development'}
                    />
                  </FormField>

                  {/* Status */}
                  <FormField>
                    <FormLabel htmlFor="status">
                      <Tag size={16} className="inline mr-1" />
                      Status
                    </FormLabel>
                    <FormSelect
                      id="status"
                      value={filters.status || ''}
                      onChange={(e) => updateFilter('status', e.currentTarget.value || undefined)}
                    >
                      <option value="">All Statuses</option>
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="DONE">Done</option>
                      <option value="BLOCKED">Blocked</option>
                    </FormSelect>
                  </FormField>

                  {/* Priority */}
                  <FormField>
                    <FormLabel htmlFor="priority">Priority</FormLabel>
                    <FormSelect
                      id="priority"
                      value={filters.priority || ''}
                      onChange={(e) => updateFilter('priority', e.currentTarget.value || undefined)}
                    >
                      <option value="">All Priorities</option>
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </FormSelect>
                  </FormField>

                  {/* Assignee */}
                  <FormField>
                    <FormLabel htmlFor="assignee">
                      <User size={16} className="inline mr-1" />
                      Assignee
                    </FormLabel>
                    <FormSelect
                      id="assignee"
                      value={filters.assigneeId || ''}
                      onChange={(e) => updateFilter('assigneeId', e.currentTarget.value || undefined)}
                    >
                      <option value="">All Assignees</option>
                      <option value="unassigned">Unassigned</option>
                      {users.map(user => (
                        <option key={user.id} value={user.id}>
                          {user.name}
                        </option>
                      ))}
                    </FormSelect>
                  </FormField>
                </div>
              )}
            </div>

            {/* Date Filters */}
            <div className="border border-gray-200 rounded-lg">
              <button
                onClick={() => toggleSection('dates')}
                className="w-full flex items-center justify-between p-3 text-left hover:bg-gray-50"
              >
                <span className="font-medium text-gray-900">
                  <Calendar size={16} className="inline mr-1" />
                  Date Filters
                </span>
                {expandedSections.has('dates') ? (
                  <ChevronUp size={16} className="text-gray-500" />
                ) : (
                  <ChevronDown size={16} className="text-gray-500" />
                )}
              </button>
              
              {expandedSections.has('dates') && (
                <div className="p-3 border-t border-gray-200 space-y-4">
                  {/* Due Date From */}
                  <FormField>
                    <FormLabel htmlFor="dueDateFrom">Due Date From</FormLabel>
                    <DatePicker
                      id="dueDateFrom"
                      value={filters.dueDateFrom ? new Date(filters.dueDateFrom) : undefined}
                      onChange={(date) => updateFilter('dueDateFrom', date?.toISOString())}
                      placeholder="Select start date"
                    />
                  </FormField>

                  {/* Due Date To */}
                  <FormField>
                    <FormLabel htmlFor="dueDateTo">Due Date To</FormLabel>
                    <DatePicker
                      id="dueDateTo"
                      value={filters.dueDateTo ? new Date(filters.dueDateTo) : undefined}
                      onChange={(date) => updateFilter('dueDateTo', date?.toISOString())}
                      placeholder="Select end date"
                    />
                  </FormField>
                </div>
              )}
            </div>

            {/* Project/Board/List Filters */}
            <div className="border border-gray-200 rounded-lg">
              <button
                onClick={() => toggleSection('location')}
                className="w-full flex items-center justify-between p-3 text-left hover:bg-gray-50"
              >
                <span className="font-medium text-gray-900">Location</span>
                {expandedSections.has('location') ? (
                  <ChevronUp size={16} className="text-gray-500" />
                ) : (
                  <ChevronDown size={16} className="text-gray-500" />
                )}
              </button>
              
              {expandedSections.has('location') && (
                <div className="p-3 border-t border-gray-200 space-y-4">
                  {/* Project */}
                  <FormField>
                    <FormLabel htmlFor="project">Project</FormLabel>
                    <FormSelect
                      id="project"
                      value={filters.projectId || ''}
                      onChange={(e) => updateFilter('projectId', e.currentTarget.value || undefined)}
                    >
                      <option value="">All Projects</option>
                      {projects.map(project => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </FormSelect>
                  </FormField>

                  {/* Board */}
                  <FormField>
                    <FormLabel htmlFor="board">Board</FormLabel>
                    <FormSelect
                      id="board"
                      value={filters.boardId || ''}
                      onChange={(e) => updateFilter('boardId', e.currentTarget.value || undefined)}
                    >
                      <option value="">All Boards</option>
                      {boards
                        .filter(board => !filters.projectId || board.projectId === filters.projectId)
                        .map(board => (
                          <option key={board.id} value={board.id}>
                            {board.name}
                          </option>
                        ))}
                    </FormSelect>
                  </FormField>

                  {/* List */}
                  <FormField>
                    <FormLabel htmlFor="list">List</FormLabel>
                    <FormSelect
                      id="list"
                      value={filters.listId || ''}
                      onChange={(e) => updateFilter('listId', e.currentTarget.value || undefined)}
                    >
                      <option value="">All Lists</option>
                      {lists
                        .filter(list => !filters.boardId || list.boardId === filters.boardId)
                        .map(list => (
                          <option key={list.id} value={list.id}>
                            {list.name}
                          </option>
                        ))}
                    </FormSelect>
                  </FormField>
                </div>
              )}
            </div>

            {/* Custom Fields */}
            {customFields.length > 0 && (
              <div className="border border-gray-200 rounded-lg">
                <button
                  onClick={() => toggleSection('custom')}
                  className="w-full flex items-center justify-between p-3 text-left hover:bg-gray-50"
                >
                  <span className="font-medium text-gray-900">Custom Fields</span>
                  {expandedSections.has('custom') ? (
                    <ChevronUp size={16} className="text-gray-500" />
                  ) : (
                    <ChevronDown size={16} className="text-gray-500" />
                  )}
                </button>
                
                {expandedSections.has('custom') && (
                  <div className="p-3 border-t border-gray-200 space-y-4">
                    {customFields.map(field => (
                      <FormField key={field.id}>
                        <FormLabel htmlFor={`custom-${field.id}`}>
                          {field.name}
                        </FormLabel>
                        <FormInput
                          id={`custom-${field.id}`}
                          value={filters.customFields?.[field.id] || ''}
                          onChange={(e) => updateCustomFieldFilter(field.id, e.currentTarget.value)}
                          placeholder={`Filter by ${field.name}`}
                        />
                      </FormField>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Task Type Filters */}
            <div className="border border-gray-200 rounded-lg">
              <button
                onClick={() => toggleSection('type')}
                className="w-full flex items-center justify-between p-3 text-left hover:bg-gray-50"
              >
                <span className="font-medium text-gray-900">Task Type</span>
                {expandedSections.has('type') ? (
                  <ChevronUp size={16} className="text-gray-500" />
                ) : (
                  <ChevronDown size={16} className="text-gray-500" />
                )}
              </button>
              
              {expandedSections.has('type') && (
                <div className="p-3 border-t border-gray-200 space-y-4">
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={filters.hasSubtasks === true}
                        onChange={(e) => updateFilter('hasSubtasks', e.target.checked ? true : undefined)}
                        className="mr-2"
                      />
                      Has Subtasks
                    </label>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={filters.isSubtask === true}
                        onChange={(e) => updateFilter('isSubtask', e.target.checked ? true : undefined)}
                        className="mr-2"
                      />
                      Is Subtask
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="border-t border-gray-200 p-4 space-y-3">
            {/* Filter Actions */}
            <div className="flex space-x-2">
              <Button
                onClick={onApplyFilters}
                className="flex-1"
                loading={loading}
              >
                Apply Filters
              </Button>
              <Button
                variant="secondary"
                onClick={onClearFilters}
                disabled={!hasActiveFilters}
              >
                <Trash2 size={16} />
              </Button>
            </div>

            {/* Save View */}
            {onSaveView && hasActiveFilters && (
              <Button
                variant="secondary"
                onClick={() => setShowSaveDialog(true)}
                className="w-full"
              >
                <Save size={16} className="mr-2" />
                Save as View
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Save View Dialog */}
      {showSaveDialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black bg-opacity-50" onClick={() => setShowSaveDialog(false)} />
          <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Save Filter View</h3>
              
              <Form onSubmit={handleSaveView}>
                <FormField>
                  <FormLabel htmlFor="view-name" required>Name</FormLabel>
                  <FormInput
                    id="view-name"
                    value={saveViewForm.name}
                    onChange={(e) => setSaveViewForm(prev => ({ ...prev, name: e.currentTarget.value }))}
                    placeholder="Enter view name"
                    required
                  />
                </FormField>

                <FormField>
                  <FormLabel htmlFor="view-description">Description</FormLabel>
                  <FormInput
                    id="view-description"
                    value={saveViewForm.description}
                    onChange={(e) => setSaveViewForm(prev => ({ ...prev, description: e.currentTarget.value }))}
                    placeholder="Enter description (optional)"
                  />
                </FormField>

                <div className="flex items-center mb-4">
                  <input
                    type="checkbox"
                    id="view-shared"
                    checked={saveViewForm.isShared}
                    onChange={(e) => setSaveViewForm(prev => ({ ...prev, isShared: e.target.checked }))}
                    className="mr-2"
                  />
                  <label htmlFor="view-shared" className="text-sm text-gray-700">
                    Share with team
                  </label>
                </div>

                <div className="flex justify-end space-x-3">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowSaveDialog(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">
                    Save View
                  </Button>
                </div>
              </Form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};