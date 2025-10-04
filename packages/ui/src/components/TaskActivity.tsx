import React from 'react';
import { clsx } from 'clsx';
import { 
  Activity, 
  User, 
  Edit3, 
  MessageSquare, 
  Paperclip, 
  UserPlus, 
  Calendar, 
  Flag,
  CheckSquare,
  Clock
} from 'lucide-react';

export interface TaskActivityProps {
  activities: ActivityItem[];
  loading?: boolean;
  className?: string;
}

export interface ActivityItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  changes?: Record<string, any>;
  userId: string;
  user: {
    id: string;
    name: string;
    avatar?: string;
  };
  createdAt: Date;
}

export const TaskActivity: React.FC<TaskActivityProps> = ({
  activities,
  loading = false,
  className
}) => {
  const getActivityIcon = (action: string) => {
    switch (action) {
      case 'created':
        return <CheckSquare size={14} className="text-green-600" />;
      case 'updated':
        return <Edit3 size={14} className="text-blue-600" />;
      case 'commented':
        return <MessageSquare size={14} className="text-purple-600" />;
      case 'attached':
        return <Paperclip size={14} className="text-orange-600" />;
      case 'assigned':
        return <UserPlus size={14} className="text-indigo-600" />;
      case 'status_changed':
        return <Flag size={14} className="text-yellow-600" />;
      case 'due_date_changed':
        return <Calendar size={14} className="text-red-600" />;
      default:
        return <Activity size={14} className="text-gray-600" />;
    }
  };

  const formatActivityMessage = (activity: ActivityItem): string => {
    const { action, changes, user } = activity;
    const userName = user.name;

    switch (action) {
      case 'created':
        return `${userName} created this task`;
      
      case 'updated':
        if (changes) {
          const changedFields = Object.keys(changes).filter(key => key !== 'updatedAt');
          if (changedFields.length === 1) {
            const field = changedFields[0];
            const fieldChange = changes && field ? changes[field] : undefined;
            const oldValue = fieldChange?.from;
            const newValue = fieldChange?.to;
            
            switch (field) {
              case 'title':
                return `${userName} changed the title from "${oldValue}" to "${newValue}"`;
              case 'description':
                return `${userName} updated the description`;
              case 'status':
                return `${userName} changed status from ${oldValue} to ${newValue}`;
              case 'priority':
                return `${userName} changed priority from ${oldValue} to ${newValue}`;
              case 'assigneeId':
                return `${userName} ${newValue ? 'assigned' : 'unassigned'} this task`;
              case 'dueDate':
                return `${userName} ${newValue ? 'set' : 'removed'} the due date`;
              default:
                return `${userName} updated ${field}`;
            }
          } else if (changedFields.length > 1) {
            return `${userName} updated ${changedFields.join(', ')}`;
          }
        }
        return `${userName} updated this task`;
      
      case 'commented':
        return `${userName} added a comment`;
      
      case 'attached':
        return `${userName} added an attachment`;
      
      case 'assigned':
        return `${userName} was assigned to this task`;
      
      case 'status_changed':
        const statusChange = changes?.status;
        const newStatus = statusChange?.to;
        return `${userName} moved this task to ${newStatus}`;
      
      case 'due_date_changed':
        const dueDateChange = changes?.dueDate;
        const dueDate = dueDateChange?.to;
        return `${userName} ${dueDate ? 'set' : 'removed'} the due date`;
      
      default:
        return `${userName} performed an action`;
    }
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const groupActivitiesByDate = (activities: ActivityItem[]) => {
    const groups: { [key: string]: ActivityItem[] } = {};
    
    activities.forEach(activity => {
      const dateKey = activity.createdAt.toDateString();
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(activity);
    });
    
    return Object.entries(groups).sort(([a], [b]) => 
      new Date(b).getTime() - new Date(a).getTime()
    );
  };

  if (loading) {
    return (
      <div className={clsx('space-y-4', className)}>
        <div className="flex items-center space-x-2">
          <Activity size={16} className="text-gray-500" />
          <h3 className="text-sm font-medium text-gray-900">Activity</h3>
        </div>
        <div className="text-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto" />
        </div>
      </div>
    );
  }

  const groupedActivities = groupActivitiesByDate(activities);

  return (
    <div className={clsx('space-y-4', className)}>
      {/* Activity Header */}
      <div className="flex items-center space-x-2">
        <Activity size={16} className="text-gray-500" />
        <h3 className="text-sm font-medium text-gray-900">
          Activity ({activities.length})
        </h3>
      </div>

      {/* Activity Timeline */}
      <div className="space-y-6">
        {activities.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <Activity size={24} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No activity yet</p>
            <p className="text-xs">Task activity will appear here</p>
          </div>
        ) : (
          groupedActivities.map(([dateKey, dayActivities]) => (
            <div key={dateKey}>
              {/* Date Header */}
              <div className="flex items-center mb-3">
                <div className="flex-1 border-t border-gray-200" />
                <span className="px-3 text-xs font-medium text-gray-500 bg-white">
                  {new Date(dateKey).toLocaleDateString(undefined, { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </span>
                <div className="flex-1 border-t border-gray-200" />
              </div>

              {/* Activities for this date */}
              <div className="space-y-3">
                {dayActivities.map((activity, index) => (
                  <div key={activity.id} className="flex space-x-3">
                    {/* Timeline line */}
                    <div className="flex flex-col items-center">
                      <div className="flex items-center justify-center w-8 h-8 bg-white border-2 border-gray-200 rounded-full">
                        {getActivityIcon(activity.action)}
                      </div>
                      {index < dayActivities.length - 1 && (
                        <div className="w-0.5 h-6 bg-gray-200 mt-2" />
                      )}
                    </div>

                    {/* Activity content */}
                    <div className="flex-1 min-w-0 pb-4">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-2">
                          {/* User avatar */}
                          {activity.user.avatar ? (
                            <img
                              src={activity.user.avatar}
                              alt={activity.user.name}
                              className="w-6 h-6 rounded-full"
                            />
                          ) : (
                            <div className="w-6 h-6 bg-gray-300 rounded-full flex items-center justify-center">
                              <User size={12} className="text-gray-600" />
                            </div>
                          )}
                          
                          {/* Activity message */}
                          <div className="text-sm text-gray-900">
                            {formatActivityMessage(activity)}
                          </div>
                        </div>

                        {/* Timestamp */}
                        <div className="flex items-center space-x-1 text-xs text-gray-500 flex-shrink-0 ml-2">
                          <Clock size={12} />
                          <span>{formatDate(activity.createdAt)}</span>
                        </div>
                      </div>

                      {/* Additional details for certain actions */}
                      {activity.action === 'commented' && activity.changes?.content && (
                        <div className="mt-2 ml-8 p-2 bg-gray-50 rounded text-sm text-gray-700 italic">
                          "{activity.changes.content.substring(0, 100)}
                          {activity.changes.content.length > 100 ? '...' : ''}"
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};