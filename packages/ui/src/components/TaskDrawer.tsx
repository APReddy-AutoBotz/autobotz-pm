import React, { useState, useEffect, memo } from 'react';
import { clsx } from 'clsx';
import { 
  Calendar, 
  User, 
  Flag, 
  Clock, 
  Plus, 
  Minus,
  Save,
  Edit3,
  CheckSquare,
  Square
} from 'lucide-react';
import { Drawer } from './Drawer';
import { Button } from './Button';
import { FormField, FormLabel, FormInput, FormTextarea, FormSelect } from './Form';
import { DatePicker } from './DatePicker';
import { TaskComments } from './TaskComments';
import { TaskAttachments } from './TaskAttachments';
import { TaskActivity } from './TaskActivity';
import type { Comment } from './TaskComments';
import type { Attachment } from './TaskAttachments';
import type { ActivityItem } from './TaskActivity';

export interface TaskDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  task?: TaskData | null;
  onSave: (taskData: Partial<TaskData>) => Promise<void>;
  onDelete?: (taskId: string) => Promise<void>;
  users?: User[];
  customFields?: CustomField[];
  loading?: boolean;
  // Collaboration features
  comments?: Comment[];
  attachments?: Attachment[];
  activities?: ActivityItem[];
  currentUserId?: string;
  onAddComment?: (content: string) => Promise<void>;
  onEditComment?: (commentId: string, content: string) => Promise<void>;
  onDeleteComment?: (commentId: string) => Promise<void>;
  onUploadAttachment?: (files: File[]) => Promise<void>;
  onDownloadAttachment?: (attachmentId: string) => Promise<void>;
  onDeleteAttachment?: (attachmentId: string) => Promise<void>;
}

export interface TaskData {
  id: string;
  title: string;
  description?: string | undefined;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE' | 'BLOCKED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate?: Date | undefined;
  assigneeId?: string | undefined;
  assignee?: User | undefined;
  subtasks?: Subtask[];
  customValues?: CustomValue[];
  comments?: Comment[];
  attachments?: Attachment[];
  activities?: ActivityItem[];
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  position: number;
}

export interface CustomField {
  id: string;
  name: string;
  type: 'TEXT' | 'NUMBER' | 'DATE' | 'SELECT' | 'MULTI_SELECT';
  options?: string[];
}

export interface CustomValue {
  id: string;
  fieldId: string;
  value: string;
  field: CustomField;
}

const statusOptions = [
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'DONE', label: 'Done' },
  { value: 'BLOCKED', label: 'Blocked' }
];

const priorityOptions = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent' }
];

const priorityColors = {
  LOW: 'text-gray-600',
  MEDIUM: 'text-blue-600',
  HIGH: 'text-orange-600',
  URGENT: 'text-red-600'
};

const TaskDrawerComponent: React.FC<TaskDrawerProps> = ({
  isOpen,
  onClose,
  task,
  onSave,
  onDelete,
  users = [],
  customFields = [],
  loading = false,
  // Collaboration props
  comments = [],
  attachments = [],
  activities = [],
  currentUserId = '',
  onAddComment,
  onEditComment,
  onDeleteComment,
  onUploadAttachment,
  onDownloadAttachment,
  onDeleteAttachment
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<Partial<TaskData>>({});
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<'details' | 'comments' | 'attachments' | 'activity'>('details');

  // Initialize form data when task changes
  useEffect(() => {
    if (task) {
      setFormData({
        title: task.title,
        description: task.description || '',
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate || undefined,
        assigneeId: task.assigneeId || undefined
      });
      setSubtasks(task.subtasks || []);
      
      // Initialize custom field values
      const customValues: Record<string, string> = {};
      task.customValues?.forEach(cv => {
        customValues[cv.fieldId] = cv.value;
      });
      setCustomFieldValues(customValues);
    } else {
      // New task defaults
      setFormData({
        title: '',
        description: '',
        status: 'TODO',
        priority: 'MEDIUM',
        dueDate: undefined,
        assigneeId: undefined
      });
      setSubtasks([]);
      setCustomFieldValues({});
    }
    setIsEditing(!task); // Edit mode for new tasks
    setErrors({});
  }, [task]);

  const handleSave = async () => {
    setErrors({});
    
    if (!formData.title?.trim()) {
      setErrors({ title: 'Title is required' });
      return;
    }

    try {
      setSaving(true);
      
      const taskData = {
        ...formData,
        title: formData.title!.trim(),
        description: formData.description?.trim() || undefined
      };

      await onSave(taskData);
      setIsEditing(false);
    } catch (error) {
      setErrors({ 
        submit: error instanceof Error ? error.message : 'Failed to save task' 
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (task) {
      // Reset to original values
      setFormData({
        title: task.title,
        description: task.description || '',
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate || undefined,
        assigneeId: task.assigneeId || undefined
      });
      setIsEditing(false);
    } else {
      // Close drawer for new task
      onClose();
    }
    setErrors({});
  };

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    
    const newSubtask: Subtask = {
      id: `temp-${Date.now()}`,
      title: newSubtaskTitle.trim(),
      completed: false,
      position: subtasks.length
    };
    
    setSubtasks([...subtasks, newSubtask]);
    setNewSubtaskTitle('');
  };

  const handleToggleSubtask = (subtaskId: string) => {
    setSubtasks(subtasks.map(st => 
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    ));
  };

  const handleRemoveSubtask = (subtaskId: string) => {
    setSubtasks(subtasks.filter(st => st.id !== subtaskId));
  };

  const handleCustomFieldChange = (fieldId: string, value: string) => {
    setCustomFieldValues(prev => ({
      ...prev,
      [fieldId]: value
    }));
  };

  const renderCustomField = (field: CustomField) => {
    const value = customFieldValues[field.id] || '';
    
    switch (field.type) {
      case 'TEXT':
        return (
          <FormInput
            value={value}
            onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
            disabled={!isEditing}
            placeholder={`Enter ${field.name.toLowerCase()}`}
          />
        );
      
      case 'NUMBER':
        return (
          <FormInput
            type="number"
            value={value}
            onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
            disabled={!isEditing}
            placeholder={`Enter ${field.name.toLowerCase()}`}
          />
        );
      
      case 'DATE':
        return (
          <DatePicker
            value={value ? new Date(value) : undefined}
            onChange={(date) => handleCustomFieldChange(field.id, date?.toISOString() || '')}
            placeholder={`Select ${field.name.toLowerCase()}`}
            disabled={!isEditing}
          />
        );
      
      case 'SELECT':
        return (
          <FormSelect
            value={value}
            onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
            disabled={!isEditing}
          >
            <option value="">Select {field.name.toLowerCase()}</option>
            {field.options?.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </FormSelect>
        );
      
      case 'MULTI_SELECT':
        // For multi-select, we'll use a simple text input for now
        // In a real implementation, you'd want a proper multi-select component
        return (
          <FormInput
            value={value}
            onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
            disabled={!isEditing}
            placeholder={`Enter ${field.name.toLowerCase()} (comma-separated)`}
          />
        );
      
      default:
        return null;
    }
  };

  const assignedUser = users.find(u => u.id === formData.assigneeId);
  const completedSubtasks = subtasks.filter(st => st.completed).length;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={task ? 'Task Details' : 'Create Task'}
      size="lg"
    >
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header Actions */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              {task && (
                <Button
                  variant={isEditing ? "secondary" : "primary"}
                  size="sm"
                  onClick={() => isEditing ? handleCancel() : setIsEditing(true)}
                >
                  <Edit3 size={16} className="mr-2" />
                  {isEditing ? 'Cancel' : 'Edit'}
                </Button>
              )}
              
              {isEditing && (
                <Button
                  size="sm"
                  onClick={handleSave}
                  loading={saving}
                >
                  <Save size={16} className="mr-2" />
                  Save
                </Button>
              )}
            </div>
            
            {task && onDelete && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onDelete(task.id)}
                className="text-red-600 hover:text-red-700"
              >
                Delete
              </Button>
            )}
          </div>

          {/* Title */}
          <FormField error={errors.title || undefined}>
            <FormLabel htmlFor="task-title" required>
              Title
            </FormLabel>
            {isEditing ? (
              <FormInput
                id="task-title"
                value={formData.title || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter task title"
                error={!!errors.title}
                className="text-lg font-medium"
              />
            ) : (
              <h2 className="text-lg font-medium text-gray-900">{formData.title}</h2>
            )}
          </FormField>

          {/* Description */}
          <FormField>
            <FormLabel htmlFor="task-description">
              Description
            </FormLabel>
            {isEditing ? (
              <FormTextarea
                id="task-description"
                value={formData.description || ''}
                onChange={(value) => setFormData(prev => ({ ...prev, description: value }))}
                placeholder="Enter task description"
                rows={4}
                preventFocusLoss={true}
                debugMode={process.env.NODE_ENV === 'development'}
              />
            ) : (
              <div className="text-gray-700 whitespace-pre-wrap">
                {formData.description || <span className="text-gray-400 italic">No description</span>}
              </div>
            )}
          </FormField>

          {/* Task Properties */}
          <div className="grid grid-cols-2 gap-4">
            {/* Status */}
            <FormField>
              <FormLabel htmlFor="task-status">
                Status
              </FormLabel>
              {isEditing ? (
                <FormSelect
                  id="task-status"
                  value={formData.status || 'TODO'}
                  onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as TaskData['status'] }))}
                >
                  {statusOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </FormSelect>
              ) : (
                <div className="flex items-center space-x-2">
                  <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">
                    {statusOptions.find(opt => opt.value === formData.status)?.label}
                  </span>
                </div>
              )}
            </FormField>

            {/* Priority */}
            <FormField>
              <FormLabel htmlFor="task-priority">
                Priority
              </FormLabel>
              {isEditing ? (
                <FormSelect
                  id="task-priority"
                  value={formData.priority || 'MEDIUM'}
                  onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value as TaskData['priority'] }))}
                >
                  {priorityOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </FormSelect>
              ) : (
                <div className="flex items-center space-x-2">
                  <Flag size={16} className={priorityColors[formData.priority as keyof typeof priorityColors]} />
                  <span className={priorityColors[formData.priority as keyof typeof priorityColors]}>
                    {priorityOptions.find(opt => opt.value === formData.priority)?.label}
                  </span>
                </div>
              )}
            </FormField>

            {/* Assignee */}
            <FormField>
              <FormLabel htmlFor="task-assignee">
                Assignee
              </FormLabel>
              {isEditing ? (
                <FormSelect
                  id="task-assignee"
                  value={formData.assigneeId || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, assigneeId: e.target.value || undefined }))}
                >
                  <option value="">Unassigned</option>
                  {users.map(user => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </FormSelect>
              ) : (
                <div className="flex items-center space-x-2">
                  <User size={16} className="text-gray-400" />
                  <span className="text-gray-700">
                    {assignedUser?.name || 'Unassigned'}
                  </span>
                </div>
              )}
            </FormField>

            {/* Due Date */}
            <FormField>
              <FormLabel htmlFor="task-due-date">
                Due Date
              </FormLabel>
              {isEditing ? (
                <DatePicker
                  value={formData.dueDate}
                  onChange={(date) => setFormData(prev => ({ ...prev, dueDate: date || undefined }))}
                  placeholder="Select due date"
                />
              ) : (
                <div className="flex items-center space-x-2">
                  <Calendar size={16} className="text-gray-400" />
                  <span className="text-gray-700">
                    {formData.dueDate ? formData.dueDate.toLocaleDateString() : 'No due date'}
                  </span>
                </div>
              )}
            </FormField>
          </div>

          {/* Subtasks */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <FormLabel>
                Subtasks {subtasks.length > 0 && (
                  <span className="text-sm text-gray-500 ml-2">
                    ({completedSubtasks}/{subtasks.length} completed)
                  </span>
                )}
              </FormLabel>
            </div>
            
            <div className="space-y-2">
              {subtasks.map((subtask) => (
                <div key={subtask.id} className="flex items-center space-x-2 p-2 bg-gray-50 rounded">
                  <button
                    onClick={() => handleToggleSubtask(subtask.id)}
                    className="flex-shrink-0"
                    disabled={!isEditing}
                  >
                    {subtask.completed ? (
                      <CheckSquare size={16} className="text-green-600" />
                    ) : (
                      <Square size={16} className="text-gray-400" />
                    )}
                  </button>
                  <span className={clsx(
                    'flex-1 text-sm',
                    subtask.completed ? 'line-through text-gray-500' : 'text-gray-900'
                  )}>
                    {subtask.title}
                  </span>
                  {isEditing && (
                    <button
                      onClick={() => handleRemoveSubtask(subtask.id)}
                      className="flex-shrink-0 text-red-500 hover:text-red-700"
                    >
                      <Minus size={16} />
                    </button>
                  )}
                </div>
              ))}
              
              {isEditing && (
                <div className="flex items-center space-x-2">
                  <FormInput
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    placeholder="Add a subtask"
                    className="flex-1"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubtask();
                      }
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={handleAddSubtask}
                    disabled={!newSubtaskTitle.trim()}
                  >
                    <Plus size={16} />
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Custom Fields */}
          {customFields.length > 0 && (
            <div>
              <FormLabel className="mb-3">Custom Fields</FormLabel>
              <div className="space-y-4">
                {customFields.map((field) => (
                  <FormField key={field.id}>
                    <FormLabel htmlFor={`custom-${field.id}`}>
                      {field.name}
                    </FormLabel>
                    {renderCustomField(field)}
                  </FormField>
                ))}
              </div>
            </div>
          )}

          {/* Tab Navigation */}
          {task && (
            <div className="border-t border-gray-200 pt-6">
              <div className="flex space-x-1 mb-6">
                {[
                  { key: 'details', label: 'Details', count: null },
                  { key: 'comments', label: 'Comments', count: comments.length },
                  { key: 'attachments', label: 'Attachments', count: attachments.length },
                  { key: 'activity', label: 'Activity', count: activities.length }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as any)}
                    className={clsx(
                      'px-3 py-2 text-sm font-medium rounded-md transition-colors',
                      activeTab === tab.key
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                    )}
                  >
                    {tab.label}
                    {tab.count !== null && tab.count > 0 && (
                      <span className="ml-2 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-blue-100 bg-blue-600 rounded-full">
                        {tab.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="min-h-[200px]">
                {activeTab === 'details' && (
                  <div className="space-y-4">
                    {/* Timestamps */}
                    <div className="flex items-center space-x-4 text-xs text-gray-500">
                      <div className="flex items-center space-x-1">
                        <Clock size={12} />
                        <span>Created {task.createdAt.toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Clock size={12} />
                        <span>Updated {task.updatedAt.toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'comments' && onAddComment && onEditComment && onDeleteComment && (
                  <TaskComments
                    comments={comments}
                    onAddComment={onAddComment}
                    onEditComment={onEditComment}
                    onDeleteComment={onDeleteComment}
                    currentUserId={currentUserId}
                    loading={loading}
                  />
                )}

                {activeTab === 'attachments' && onUploadAttachment && onDownloadAttachment && onDeleteAttachment && (
                  <TaskAttachments
                    attachments={attachments}
                    onUpload={onUploadAttachment}
                    onDownload={onDownloadAttachment}
                    onDelete={onDeleteAttachment}
                    loading={loading}
                  />
                )}

                {activeTab === 'activity' && (
                  <TaskActivity
                    activities={activities}
                    loading={loading}
                  />
                )}
              </div>
            </div>
          )}

          {/* Error Display */}
          {errors.submit && (
            <div className="text-red-600 text-sm bg-red-50 p-3 rounded">
              {errors.submit}
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
};

// Memoize TaskDrawer to prevent unnecessary re-renders
export const TaskDrawer = memo(TaskDrawerComponent);