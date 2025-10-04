import React, { memo } from 'react';
import { clsx } from 'clsx';
import { Calendar, User, Paperclip, MessageSquare, AlertCircle } from 'lucide-react';

export interface TaskCardProps {
  task: {
    id: string;
    title: string;
    description?: string;
    status: string;
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    dueDate?: string;
    assignee?: {
      id: string;
      name: string;
      avatar?: string;
    } | null;
    attachmentCount?: number;
    commentCount?: number;
    subtaskCount?: number;
    completedSubtasks?: number;
    tags?: string[];
  };
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  draggable?: boolean;
  className?: string;
}

const priorityColors = {
  LOW: 'bg-gray-100 text-gray-800',
  MEDIUM: 'bg-blue-100 text-blue-800',
  HIGH: 'bg-orange-100 text-orange-800',
  URGENT: 'bg-red-100 text-red-800'
};

const priorityIcons = {
  LOW: null,
  MEDIUM: null,
  HIGH: <AlertCircle className="w-3 h-3" />,
  URGENT: <AlertCircle className="w-3 h-3" />
};

const TaskCardComponent: React.FC<TaskCardProps> = ({
  task,
  onClick,
  draggable = false,
  className
}) => {
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date();
  const isDueSoon = task.dueDate && 
    new Date(task.dueDate) > new Date() && 
    new Date(task.dueDate) <= new Date(Date.now() + 24 * 60 * 60 * 1000); // Due within 24 hours

  const formatDueDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Due today';
    if (diffDays === 1) return 'Due tomorrow';
    if (diffDays === -1) return 'Due yesterday';
    if (diffDays < 0) return `Overdue by ${Math.abs(diffDays)} days`;
    if (diffDays <= 7) return `Due in ${diffDays} days`;
    
    return date.toLocaleDateString();
  };

  return (
    <div
      className={clsx(
        'bg-white rounded-lg border border-gray-200 p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer',
        draggable && 'hover:scale-[1.02] transition-transform',
        className
      )}
      onClick={onClick}
      draggable={draggable}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <h3 className="text-sm font-medium text-gray-900 line-clamp-2 mb-1">
            {task.title}
          </h3>
          
          {/* Priority Badge */}
          <div className="flex items-center space-x-2">
            <span className={clsx(
              'inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium',
              priorityColors[task.priority]
            )}>
              {priorityIcons[task.priority]}
              <span>{task.priority}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Description */}
      {task.description && (
        <p className="text-xs text-gray-600 line-clamp-2 mb-3">
          {task.description}
        </p>
      )}

      {/* Tags */}
      {task.tags && task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {task.tags.slice(0, 3).map((tag, index) => (
            <span
              key={index}
              className="inline-block px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded"
            >
              {tag}
            </span>
          ))}
          {task.tags.length > 3 && (
            <span className="inline-block px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded">
              +{task.tags.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Subtasks Progress */}
      {task.subtaskCount && task.subtaskCount > 0 && (
        <div className="mb-3">
          <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
            <span>Subtasks</span>
            <span>{task.completedSubtasks || 0}/{task.subtaskCount}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-1.5">
            <div
              className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
              style={{
                width: `${((task.completedSubtasks || 0) / task.subtaskCount) * 100}%`
              }}
            />
          </div>
        </div>
      )}

      {/* Due Date */}
      {task.dueDate && (
        <div className={clsx(
          'flex items-center space-x-1 text-xs mb-3',
          isOverdue ? 'text-red-600' : isDueSoon ? 'text-orange-600' : 'text-gray-600'
        )}>
          <Calendar className="w-3 h-3" />
          <span>{formatDueDate(task.dueDate)}</span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between">
        {/* Assignee */}
        <div className="flex items-center space-x-2">
          {task.assignee ? (
            <div className="flex items-center space-x-2">
              {task.assignee.avatar ? (
                <img
                  src={task.assignee.avatar}
                  alt={task.assignee.name}
                  className="w-6 h-6 rounded-full"
                />
              ) : (
                <div className="w-6 h-6 bg-gray-300 rounded-full flex items-center justify-center">
                  <User className="w-3 h-3 text-gray-600" />
                </div>
              )}
              <span className="text-xs text-gray-600 truncate max-w-20">
                {task.assignee.name}
              </span>
            </div>
          ) : (
            <div className="flex items-center space-x-1 text-xs text-gray-400">
              <User className="w-3 h-3" />
              <span>Unassigned</span>
            </div>
          )}
        </div>

        {/* Metadata */}
        <div className="flex items-center space-x-3 text-xs text-gray-500">
          {task.attachmentCount && task.attachmentCount > 0 && (
            <div className="flex items-center space-x-1">
              <Paperclip className="w-3 h-3" />
              <span>{task.attachmentCount}</span>
            </div>
          )}
          
          {task.commentCount && task.commentCount > 0 && (
            <div className="flex items-center space-x-1">
              <MessageSquare className="w-3 h-3" />
              <span>{task.commentCount}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Memoize TaskCard to prevent unnecessary re-renders
export const TaskCard = memo(TaskCardComponent);