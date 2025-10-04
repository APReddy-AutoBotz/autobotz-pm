/**
 * Advanced KanbanBoard Component
 * Enhanced Kanban with swimlanes, process flows, and analytics
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTheme, useThemeStyles, kanbanColors, type KanbanColumnType } from '../theme';

export interface KanbanTask {
  id: string;
  title: string;
  description?: string;
  assignee?: {
    id: string;
    name: string;
    avatar?: string;
  };
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate?: Date;
  tags?: string[];
  estimatedHours?: number;
  actualHours?: number;
  blockedReason?: string;
  subtasks?: { id: string; title: string; completed: boolean }[];
  attachments?: number;
  comments?: number;
}

export interface KanbanColumn {
  id: string;
  title: string;
  type: KanbanColumnType;
  tasks: KanbanTask[];
  wipLimit?: number;
  color?: string;
}

export interface KanbanSwimlane {
  id: string;
  title: string;
  color: string;
  columns: KanbanColumn[];
}

export interface ProcessMetrics {
  cycleTime: number;
  leadTime: number;
  throughput: number;
  wipCount: number;
  bottlenecks: string[];
  efficiency: number;
}

export interface KanbanBoardProps {
  columns?: KanbanColumn[];
  swimlanes?: KanbanSwimlane[];
  viewType?: 'kanban' | 'swimlanes' | 'process-flow' | 'timeline';
  showMetrics?: boolean;
  showBottlenecks?: boolean;
  enableDragDrop?: boolean;
  wipLimitsEnabled?: boolean;
  showProcessFlow?: boolean;
  metrics?: ProcessMetrics;
  onTaskMove?: (taskId: string, fromColumn: string, toColumn: string, fromSwimlane?: string, toSwimlane?: string) => void;
  onTaskClick?: (task: KanbanTask) => void;
  onTaskCreate?: (columnId: string, swimlaneId?: string) => void;
  onColumnCreate?: (title: string, type: KanbanColumnType) => void;
  onMetricsUpdate?: (metrics: ProcessMetrics) => void;
  className?: string;
}

export function KanbanBoard({
  columns = [],
  swimlanes = [],
  viewType = 'kanban',
  showMetrics = true,
  showBottlenecks = true,
  enableDragDrop = true,
  wipLimitsEnabled = false,
  showProcessFlow = false,
  metrics,
  onTaskMove,
  onTaskClick,
  onTaskCreate,
  onColumnCreate,
  onMetricsUpdate,
  className = '',
}: KanbanBoardProps) {
  const { config } = useTheme();
  const styles = useThemeStyles();
  
  const [draggedTask, setDraggedTask] = useState<KanbanTask | null>(null);
  const [draggedFrom, setDraggedFrom] = useState<{ columnId: string; swimlaneId?: string } | null>(null);
  const [hoveredColumn, setHoveredColumn] = useState<string | null>(null);
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [filterTags, setFilterTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  const boardRef = useRef<HTMLDivElement>(null);

  // Calculate real-time metrics
  const calculateMetrics = useCallback((): ProcessMetrics => {
    const allTasks = viewType === 'swimlanes' 
      ? swimlanes.flatMap(lane => lane.columns.flatMap(col => col.tasks))
      : columns.flatMap(col => col.tasks);

    const inProgressTasks = allTasks.filter(task => 
      ['inProgress', 'review', 'testing'].includes(
        columns.find(col => col.tasks.includes(task))?.type || ''
      )
    );

    const completedTasks = allTasks.filter(task =>
      columns.find(col => col.tasks.includes(task))?.type === 'done'
    );

    // Calculate bottlenecks (columns with high WIP or slow flow)
    const bottlenecks = columns
      .filter(col => {
        const wipCount = col.tasks.length;
        const wipLimit = col.wipLimit || Infinity;
        return wipCount >= wipLimit * 0.8; // 80% of WIP limit
      })
      .map(col => col.id);

    return {
      cycleTime: 3.5, // Average days (would be calculated from actual data)
      leadTime: 7.2, // Average days
      throughput: completedTasks.length,
      wipCount: inProgressTasks.length,
      bottlenecks,
      efficiency: completedTasks.length / Math.max(allTasks.length, 1) * 100,
    };
  }, [columns, swimlanes, viewType]);

  // Update metrics when data changes
  useEffect(() => {
    if (showMetrics && onMetricsUpdate) {
      const newMetrics = calculateMetrics();
      onMetricsUpdate(newMetrics);
    }
  }, [columns, swimlanes, showMetrics, onMetricsUpdate, calculateMetrics]);

  // Filter tasks based on search and tags
  const filterTasks = useCallback((tasks: KanbanTask[]) => {
    return tasks.filter(task => {
      const matchesSearch = !searchQuery || 
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesTags = filterTags.length === 0 ||
        filterTags.some(tag => task.tags?.includes(tag));
      
      return matchesSearch && matchesTags;
    });
  }, [searchQuery, filterTags]);

  // Drag and drop handlers
  const handleDragStart = useCallback((task: KanbanTask, columnId: string, swimlaneId?: string) => {
    if (!enableDragDrop) return;
    
    setDraggedTask(task);
    setDraggedFrom({ columnId, swimlaneId });
  }, [enableDragDrop]);

  const handleDragOver = useCallback((e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    setHoveredColumn(columnId);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, columnId: string, swimlaneId?: string) => {
    e.preventDefault();
    
    if (!draggedTask || !draggedFrom || !onTaskMove) return;
    
    // Check WIP limits
    const targetColumn = columns.find(col => col.id === columnId);
    if (wipLimitsEnabled && targetColumn?.wipLimit && targetColumn.tasks.length >= targetColumn.wipLimit) {
      alert(`WIP limit reached for ${targetColumn.title} (${targetColumn.wipLimit})`);
      return;
    }
    
    onTaskMove(draggedTask.id, draggedFrom.columnId, columnId, draggedFrom.swimlaneId, swimlaneId);
    
    setDraggedTask(null);
    setDraggedFrom(null);
    setHoveredColumn(null);
  }, [draggedTask, draggedFrom, onTaskMove, columns, wipLimitsEnabled]);

  const renderTaskCard = (task: KanbanTask) => {
    const isSelected = selectedTasks.has(task.id);
    const priorityColor = {
      LOW: 'bg-gray-100 text-gray-700',
      MEDIUM: 'bg-blue-100 text-blue-700',
      HIGH: 'bg-orange-100 text-orange-700',
      URGENT: 'bg-red-100 text-red-700 animate-pulse',
    }[task.priority];

    const isOverdue = task.dueDate && task.dueDate < new Date();

    return (
      <div
        key={task.id}
        className={`
          bg-white rounded-lg shadow-sm border-2 p-2 md:p-3 cursor-pointer transition-all duration-200
          hover:shadow-md active:scale-95 md:hover:-translate-y-0.5
          ${isSelected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'}
          ${task.blockedReason ? 'border-red-300 bg-red-50' : ''}
          ${isOverdue ? 'border-orange-300 bg-orange-50' : ''}
        `}
        draggable={enableDragDrop && !isMobileView}
        onDragStart={(e) => {
          if (!isMobileView) {
            const column = columns.find(col => col.tasks.includes(task));
            if (column) {
              handleDragStart(task, column.id);
            }
          }
        }}
        onClick={() => onTaskClick?.(task)}
      >
        {/* Task Header - Mobile optimized */}
        <div className="flex items-start justify-between mb-2">
          <h4 className="font-medium text-gray-900 text-sm md:text-sm line-clamp-2 flex-1 pr-2">
            {task.title}
          </h4>
          <div className={`px-1.5 py-0.5 md:px-2 md:py-1 rounded-full text-xs font-medium flex-shrink-0 ${priorityColor}`}>
            <span className="md:hidden">
              {task.priority === 'URGENT' ? '🔥' : task.priority === 'HIGH' ? '🔴' : task.priority === 'MEDIUM' ? '🟡' : '🟢'}
            </span>
            <span className="hidden md:inline">{task.priority}</span>
          </div>
        </div>

        {/* Task Description - Hidden on mobile to save space */}
        {task.description && (
          <p className="hidden md:block text-gray-600 text-xs mb-2 line-clamp-2">
            {task.description}
          </p>
        )}

        {/* Blocked Indicator - Compact on mobile */}
        {task.blockedReason && (
          <div className="flex items-center mb-2 p-1.5 md:p-2 bg-red-100 rounded text-xs text-red-700">
            <svg className="w-3 h-3 mr-1 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
            </svg>
            <span className="md:hidden">Blocked</span>
            <span className="hidden md:inline">Blocked: {task.blockedReason}</span>
          </div>
        )}

        {/* Tags - Fewer on mobile */}
        {task.tags && task.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {task.tags.slice(0, isMobileView ? 2 : 3).map(tag => (
              <span
                key={tag}
                className="px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-100 text-gray-600 rounded-full text-xs truncate max-w-20 md:max-w-none"
              >
                {tag}
              </span>
            ))}
            {task.tags.length > (isMobileView ? 2 : 3) && (
              <span className="px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-100 text-gray-600 rounded-full text-xs">
                +{task.tags.length - (isMobileView ? 2 : 3)}
              </span>
            )}
          </div>
        )}

        {/* Progress Bar for Subtasks */}
        {task.subtasks && task.subtasks.length > 0 && (
          <div className="mb-2">
            <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
              <span>Subtasks</span>
              <span>
                {task.subtasks.filter(st => st.completed).length}/{task.subtasks.length}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div
                className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                style={{
                  width: `${(task.subtasks.filter(st => st.completed).length / task.subtasks.length) * 100}%`
                }}
              />
            </div>
          </div>
        )}

        {/* Task Footer */}
        <div className="flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center space-x-2">
            {/* Assignee */}
            {task.assignee && (
              <div className="flex items-center">
                {task.assignee.avatar ? (
                  <img
                    src={task.assignee.avatar}
                    alt={task.assignee.name}
                    className="w-5 h-5 rounded-full"
                  />
                ) : (
                  <div className="w-5 h-5 rounded-full bg-gray-400 flex items-center justify-center text-white text-xs">
                    {task.assignee.name.charAt(0)}
                  </div>
                )}
              </div>
            )}

            {/* Attachments */}
            {task.attachments && task.attachments > 0 && (
              <div className="flex items-center">
                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8 4a3 3 0 00-3 3v4a5 5 0 0010 0V7a1 1 0 112 0v4a7 7 0 11-14 0V7a5 5 0 0110 0v4a3 3 0 11-6 0V7a1 1 0 012 0v4a1 1 0 102 0V7a3 3 0 00-3-3z" clipRule="evenodd"/>
                </svg>
                {task.attachments}
              </div>
            )}

            {/* Comments */}
            {task.comments && task.comments > 0 && (
              <div className="flex items-center">
                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd"/>
                </svg>
                {task.comments}
              </div>
            )}
          </div>

          {/* Due Date */}
          {task.dueDate && (
            <div className={`flex items-center ${isOverdue ? 'text-red-600' : ''}`}>
              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd"/>
              </svg>
              {task.dueDate.toLocaleDateString()}
            </div>
          )}
        </div>

        {/* Effort Tracking */}
        {(task.estimatedHours || task.actualHours) && (
          <div className="mt-2 pt-2 border-t border-gray-100">
            <div className="flex justify-between text-xs text-gray-600">
              {task.estimatedHours && (
                <span>Est: {task.estimatedHours}h</span>
              )}
              {task.actualHours && (
                <span>Actual: {task.actualHours}h</span>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderColumn = (column: KanbanColumn, swimlaneId?: string) => {
    const columnColor = kanbanColors[column.type];
    const isHovered = hoveredColumn === column.id;
    const filteredTasks = filterTasks(column.tasks);
    const isOverWipLimit = wipLimitsEnabled && column.wipLimit && column.tasks.length > column.wipLimit;
    const isBottleneck = metrics?.bottlenecks.includes(column.id);

    return (
      <div
        key={column.id}
        className={`
          flex-shrink-0 w-full md:w-80 bg-gray-50 rounded-lg p-3 md:p-4 transition-all duration-200
          ${isHovered ? 'ring-2 ring-blue-300' : ''}
          ${isBottleneck ? 'ring-2 ring-orange-300 bg-orange-50' : ''}
        `}
        onDragOver={(e) => handleDragOver(e, column.id)}
        onDrop={(e) => handleDrop(e, column.id, swimlaneId)}
      >
        {/* Column Header - Mobile optimized */}
        <div className="flex items-center justify-between mb-3 md:mb-4">
          <div className="flex items-center min-w-0 flex-1">
            <div
              className="w-3 h-3 rounded-full mr-2 flex-shrink-0"
              style={{ backgroundColor: columnColor.background }}
            />
            <h3 className="font-semibold text-gray-900 text-sm md:text-base truncate">{column.title}</h3>
            <span className="ml-2 px-2 py-1 bg-gray-200 text-gray-600 rounded-full text-xs flex-shrink-0">
              {filteredTasks.length}
            </span>
          </div>

          <div className="flex items-center space-x-2 flex-shrink-0">
            {/* WIP Limit Indicator */}
            {wipLimitsEnabled && column.wipLimit && (
              <div className={`text-xs px-2 py-1 rounded ${
                isOverWipLimit ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'
              }`}>
                {column.tasks.length}/{column.wipLimit}
              </div>
            )}

            {/* Bottleneck Indicator */}
            {isBottleneck && (
              <div className="text-orange-600" title="Bottleneck detected">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
                </svg>
              </div>
            )}
          </div>
        </div>

        {/* Tasks - Mobile optimized */}
        <div className="space-y-2 md:space-y-3 min-h-[200px] max-h-[calc(100vh-300px)] md:max-h-none overflow-y-auto">
          {filteredTasks.map(renderTaskCard)}
          
          {/* Add Task Button */}
          <button
            onClick={() => onTaskCreate?.(column.id, swimlaneId)}
            className="w-full p-2 md:p-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-gray-400 hover:text-gray-600 transition-colors text-sm md:text-base"
          >
            <span className="md:hidden">+ Task</span>
            <span className="hidden md:inline">+ Add Task</span>
          </button>
        </div>
      </div>
    );
  };

  const renderMetricsPanel = () => {
    if (!showMetrics || !metrics) return null;

    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <h3 className="font-semibold text-gray-900 mb-4">Process Metrics</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">{metrics.cycleTime.toFixed(1)}</div>
            <div className="text-sm text-gray-600">Cycle Time (days)</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">{metrics.leadTime.toFixed(1)}</div>
            <div className="text-sm text-gray-600">Lead Time (days)</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">{metrics.throughput}</div>
            <div className="text-sm text-gray-600">Throughput</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-orange-600">{metrics.wipCount}</div>
            <div className="text-sm text-gray-600">WIP Count</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-indigo-600">{metrics.efficiency.toFixed(1)}%</div>
            <div className="text-sm text-gray-600">Efficiency</div>
          </div>
        </div>
        
        {metrics.bottlenecks.length > 0 && (
          <div className="mt-4 p-3 bg-orange-50 rounded-lg">
            <div className="flex items-center text-orange-700">
              <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
              </svg>
              Bottlenecks detected in {metrics.bottlenecks.length} column{metrics.bottlenecks.length !== 1 ? 's' : ''}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderFilters = () => {
    const allTags = Array.from(new Set(
      (viewType === 'swimlanes' 
        ? swimlanes.flatMap(lane => lane.columns.flatMap(col => col.tasks))
        : columns.flatMap(col => col.tasks)
      ).flatMap(task => task.tags || [])
    ));

    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-base w-64"
            />
            
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">Tags:</span>
              {allTags.slice(0, 5).map(tag => (
                <button
                  key={tag}
                  onClick={() => {
                    setFilterTags(prev => 
                      prev.includes(tag) 
                        ? prev.filter(t => t !== tag)
                        : [...prev, tag]
                    );
                  }}
                  className={`px-2 py-1 rounded-full text-xs transition-colors ${
                    filterTags.includes(tag)
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setFilterTags([])}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Mobile view state
  const [isMobileView, setIsMobileView] = useState(false);
  const [selectedColumnIndex, setSelectedColumnIndex] = useState(0);

  // Detect mobile view
  useEffect(() => {
    const checkMobile = () => {
      setIsMobileView(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Mobile column navigation
  const navigateColumn = (direction: 'prev' | 'next') => {
    const totalColumns = viewType === 'swimlanes' ? swimlanes[0]?.columns.length || 0 : columns.length;
    if (direction === 'prev' && selectedColumnIndex > 0) {
      setSelectedColumnIndex(selectedColumnIndex - 1);
    } else if (direction === 'next' && selectedColumnIndex < totalColumns - 1) {
      setSelectedColumnIndex(selectedColumnIndex + 1);
    }
  };

  // Touch handlers for mobile swipe
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > 50;
    const isRightSwipe = distance < -50;

    if (isLeftSwipe) {
      navigateColumn('next');
    } else if (isRightSwipe) {
      navigateColumn('prev');
    }
  };

  return (
    <div className={`h-full flex flex-col ${className}`}>
      {/* Mobile-optimized filters */}
      <div className="block md:hidden">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-4">
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Desktop filters */}
      <div className="hidden md:block">
        {renderFilters()}
      </div>

      {/* Mobile-optimized metrics */}
      {showMetrics && metrics && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-4 md:p-4 md:mb-6">
          <h3 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">Process Metrics</h3>
          <div className="grid grid-cols-3 md:grid-cols-5 gap-2 md:gap-4">
            <div className="text-center">
              <div className="text-lg md:text-2xl font-bold text-blue-600">{metrics.cycleTime.toFixed(1)}</div>
              <div className="text-xs md:text-sm text-gray-600">Cycle Time</div>
            </div>
            <div className="text-center">
              <div className="text-lg md:text-2xl font-bold text-green-600">{metrics.leadTime.toFixed(1)}</div>
              <div className="text-xs md:text-sm text-gray-600">Lead Time</div>
            </div>
            <div className="text-center">
              <div className="text-lg md:text-2xl font-bold text-purple-600">{metrics.throughput}</div>
              <div className="text-xs md:text-sm text-gray-600">Throughput</div>
            </div>
            <div className="text-center md:block hidden">
              <div className="text-2xl font-bold text-orange-600">{metrics.wipCount}</div>
              <div className="text-sm text-gray-600">WIP Count</div>
            </div>
            <div className="text-center md:block hidden">
              <div className="text-2xl font-bold text-indigo-600">{metrics.efficiency.toFixed(1)}%</div>
              <div className="text-sm text-gray-600">Efficiency</div>
            </div>
          </div>
          
          {metrics.bottlenecks.length > 0 && (
            <div className="mt-3 p-2 md:mt-4 md:p-3 bg-orange-50 rounded-lg">
              <div className="flex items-center text-orange-700 text-sm">
                <svg className="w-3 h-3 md:w-4 md:h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
                </svg>
                Bottlenecks detected
              </div>
            </div>
          )}
        </div>
      )}
      
      <div ref={boardRef} className="flex-1 overflow-hidden">
        {isMobileView ? (
          // Mobile single-column view with swipe navigation
          <div 
            className="h-full flex flex-col"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Mobile column navigation */}
            <div className="flex items-center justify-between bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-4">
              <button
                onClick={() => navigateColumn('prev')}
                disabled={selectedColumnIndex === 0}
                className="p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              
              <div className="text-center">
                <h3 className="font-semibold text-gray-900">
                  {viewType === 'swimlanes' 
                    ? swimlanes[0]?.columns[selectedColumnIndex]?.title || 'Column'
                    : columns[selectedColumnIndex]?.title || 'Column'
                  }
                </h3>
                <p className="text-xs text-gray-500">
                  {selectedColumnIndex + 1} of {viewType === 'swimlanes' ? swimlanes[0]?.columns.length || 0 : columns.length}
                </p>
              </div>
              
              <button
                onClick={() => navigateColumn('next')}
                disabled={selectedColumnIndex >= (viewType === 'swimlanes' ? swimlanes[0]?.columns.length || 0 : columns.length) - 1}
                className="p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            {/* Mobile column content */}
            <div className="flex-1 overflow-y-auto">
              {viewType === 'swimlanes' ? (
                swimlanes.map(swimlane => (
                  <div key={swimlane.id} className="mb-6">
                    <div className="flex items-center mb-3 px-1">
                      <div
                        className="w-3 h-3 rounded-full mr-2"
                        style={{ backgroundColor: swimlane.color }}
                      />
                      <h4 className="text-sm font-medium text-gray-700">{swimlane.title}</h4>
                    </div>
                    {swimlane.columns[selectedColumnIndex] && (
                      <div className="w-full">
                        {renderColumn(swimlane.columns[selectedColumnIndex], swimlane.id)}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                columns[selectedColumnIndex] && (
                  <div className="w-full">
                    {renderColumn(columns[selectedColumnIndex])}
                  </div>
                )
              )}
            </div>
          </div>
        ) : (
          // Desktop view (existing layout)
          <div className="overflow-x-auto">
            {viewType === 'swimlanes' ? (
              <div className="space-y-6">
                {swimlanes.map(swimlane => (
                  <div key={swimlane.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                    <div className="flex items-center mb-4">
                      <div
                        className="w-4 h-4 rounded-full mr-3"
                        style={{ backgroundColor: swimlane.color }}
                      />
                      <h2 className="text-lg font-semibold text-gray-900">{swimlane.title}</h2>
                    </div>
                    <div className="flex space-x-4 overflow-x-auto pb-4">
                      {swimlane.columns.map(column => renderColumn(column, swimlane.id))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex space-x-4 pb-4 min-w-max">
                {columns.map(column => renderColumn(column))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default KanbanBoard;