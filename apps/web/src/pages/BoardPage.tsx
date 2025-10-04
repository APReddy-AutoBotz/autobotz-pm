import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { 
  Plus, 
  MoreHorizontal, 
  ArrowLeft, 
  LayoutGrid, 
  List as ListIcon,
  Settings,
  Trash2,
  Filter,
  BookmarkIcon,
  X
} from 'lucide-react';
import { Button, Modal, Form, FormField, FormLabel, FormInput, FormTextarea, TaskDrawer } from '@autobotz-pm/ui';
import { PageHeader } from '../components/ui/PageHeader';
import { useApi } from '../hooks/useApi';
import { useFilters } from '../hooks/useFilters';
import { useUrlFilters } from '../hooks/useUrlFilters';
import { FilterPanel } from '../components/FilterPanel';
import { SavedViewsManager } from '../components/SavedViewsManager';
import type { Board, List, Task, Project, User, CustomField, TaskWithRelations, TaskFilterQuery } from '@autobotz-pm/types';

interface BoardWithLists extends Board {
  lists: (List & { tasks: Task[] })[];
  project: Project;
}

type ViewType = 'kanban' | 'list';

export const BoardPage: React.FC = () => {
  const { projectId, boardId } = useParams<{ projectId: string; boardId: string }>();
  const navigate = useNavigate();
  const { apiCall } = useApi();
  const { filterTasks, loading: filterLoading } = useFilters();
  const { filters, updateFilters, clearFilters, applyViewFilters } = useUrlFilters();

  const [board, setBoard] = useState<BoardWithLists | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewType, setViewType] = useState<ViewType>('kanban');
  const [filteredTasks, setFilteredTasks] = useState<Task[]>([]);
  const [isFiltered, setIsFiltered] = useState(false);
  
  // Panel states
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [isSavedViewsOpen, setIsSavedViewsOpen] = useState(false);
  
  // Modal states
  const [isCreateListModalOpen, setIsCreateListModalOpen] = useState(false);
  const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  
  // Task drawer states
  const [isTaskDrawerOpen, setIsTaskDrawerOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskWithRelations | null>(null);
  const [taskDrawerLoading, setTaskDrawerLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; name: string; }>>([]);
  const [boards, setBoards] = useState<Array<{ id: string; name: string; projectId: string; }>>([]);
  const [lists, setLists] = useState<Array<{ id: string; name: string; boardId: string; }>>([]);
  
  // Form states
  const [createListForm, setCreateListForm] = useState({ name: '' });
  const [createTaskForm, setCreateTaskForm] = useState({
    title: '',
    description: ''
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Load board data
  const loadBoard = async () => {
    if (!boardId) return;
    
    try {
      setLoading(true);
      const response = await apiCall(`/boards/${boardId}`);
      
      // Ensure the board has the correct structure
      const boardData = {
        ...response,
        lists: (response.lists || []).map((list: any) => ({
          ...list,
          tasks: list.tasks || []
        }))
      };
      
      setBoard(boardData);
    } catch (error) {
      console.error('Failed to load board:', error);
      // Navigate back to projects if board not found
      navigate(`/projects/${projectId}`);
    } finally {
      setLoading(false);
    }
  };

  // Load users and custom fields for task drawer
  const loadTaskDrawerData = async () => {
    try {
      const [usersResponse, customFieldsResponse] = await Promise.all([
        apiCall('/organizations/current/users'),
        apiCall('/custom-fields')
      ]);
      setUsers(usersResponse.data || []);
      setCustomFields(customFieldsResponse.data || []);
    } catch (error) {
      console.error('Failed to load task drawer data:', error);
    }
  };

  // Load filter data (projects, boards, lists)
  const loadFilterData = async () => {
    try {
      // Load projects and boards with individual error handling
      const projectsPromise = apiCall('/projects').catch(() => ({ data: [] }));
      const boardsPromise = apiCall('/boards').catch(() => ({ data: [] }));
      
      const [projectsResponse, boardsResponse] = await Promise.all([
        projectsPromise,
        boardsPromise
      ]);
      
      setProjects(projectsResponse.data || []);
      setBoards(boardsResponse.data || []);
      
      // Extract lists from current board
      if (board) {
        setLists(board.lists?.map(list => ({
          id: list.id,
          name: list.name,
          boardId: board.id
        })) || []);
      }
    } catch (error) {
      console.error('Failed to load filter data:', error);
      // Set empty arrays as fallback
      setProjects([]);
      setBoards([]);
      setLists([]);
    }
  };

  // Apply filters to tasks
  const applyFilters = async () => {
    if (!board || Object.keys(filters).length === 0) {
      setFilteredTasks([]);
      setIsFiltered(false);
      return;
    }

    try {
      const filterQuery: TaskFilterQuery = {
        ...filters,
        boardId: boardId, // Always filter by current board
        page: 1,
        limit: 1000, // Get all tasks for the board
        sortBy: 'position',
        sortOrder: 'asc'
      };

      const result = await filterTasks(filterQuery);
      setFilteredTasks(result.tasks || []);
      setIsFiltered(true);
    } catch (error) {
      console.error('Failed to apply filters:', error);
      setFilteredTasks([]);
      setIsFiltered(false);
    }
  };

  // Clear filters
  const handleClearFilters = () => {
    clearFilters();
    setFilteredTasks([]);
    setIsFiltered(false);
  };

  // Save current filters as a view
  const handleSaveView = async (name: string, description?: string, isShared?: boolean) => {
    try {
      // This will be handled by the SavedViewsManager component
      console.log('Saving view:', { name, description, isShared, filters });
    } catch (error) {
      console.error('Failed to save view:', error);
    }
  };

  // Apply a saved view
  const handleApplyView = (view: any) => {
    applyViewFilters(view.filters);
    setIsSavedViewsOpen(false);
  };

  // Open task drawer with specific task
  const openTaskDrawer = async (taskId: string) => {
    try {
      setTaskDrawerLoading(true);
      setIsTaskDrawerOpen(true);
      
      // Load full task details
      const taskResponse = await apiCall(`/tasks/${taskId}`);
      setSelectedTask(taskResponse);
      
      // Load users and custom fields if not already loaded
      if (users.length === 0 || customFields.length === 0) {
        await loadTaskDrawerData();
      }
    } catch (error) {
      console.error('Failed to load task:', error);
      setIsTaskDrawerOpen(false);
    } finally {
      setTaskDrawerLoading(false);
    }
  };

  // Close task drawer
  const closeTaskDrawer = () => {
    setIsTaskDrawerOpen(false);
    setSelectedTask(null);
    setTaskDrawerLoading(false);
  };

  // Save task changes
  const handleSaveTask = async (taskData: Partial<TaskWithRelations>) => {
    if (!selectedTask) return;
    
    try {
      const response = await apiCall(`/tasks/${selectedTask.id}`, {
        method: 'PUT',
        body: taskData
      });
      
      // Update task in board state
      if (board) {
        const updatedLists = board.lists.map(list => ({
          ...list,
          tasks: (list.tasks || []).map(task => 
            task.id === selectedTask.id ? { ...task, ...response } : task
          )
        }));
        setBoard({ ...board, lists: updatedLists });
      }
      
      // Update selected task
      setSelectedTask({ ...selectedTask, ...response });
    } catch (error) {
      throw error; // Re-throw to be handled by TaskDrawer
    }
  };

  // Delete task
  const handleDeleteTask = async (taskId: string) => {
    try {
      await apiCall(`/tasks/${taskId}`, { method: 'DELETE' });
      
      // Remove task from board state
      if (board) {
        const updatedLists = board.lists.map(list => ({
          ...list,
          tasks: (list.tasks || []).filter(task => task.id !== taskId)
        }));
        setBoard({ ...board, lists: updatedLists });
      }
      
      closeTaskDrawer();
    } catch (error) {
      throw error; // Re-throw to be handled by TaskDrawer
    }
  };

  useEffect(() => {
    loadBoard();
  }, [boardId]);

  // Load filter data when board is loaded
  useEffect(() => {
    if (board) {
      loadFilterData();
    }
  }, [board]);

  // Apply filters when filters change
  useEffect(() => {
    applyFilters();
  }, [filters, board]);

  // Handle drag and drop
  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination || !board) return;

    const { source, destination, draggableId } = result;

    // If dropped in the same position, do nothing
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return;
    }

    // Create a copy of the board state for optimistic updates
    const newBoard = { ...board };
    const sourceList = newBoard.lists.find(list => list.id === source.droppableId);
    const destList = newBoard.lists.find(list => list.id === destination.droppableId);

    if (!sourceList || !destList) return;

    // Remove task from source list
    const sourceTasks = sourceList.tasks || [];
    const [movedTask] = sourceTasks.splice(source.index, 1);
    
    // Add task to destination list
    const destTasks = destList.tasks || [];
    destTasks.splice(destination.index, 0, movedTask);

    // Update local state optimistically
    setBoard(newBoard);

    try {
      // Make API call to update task position
      await apiCall(`/tasks/${draggableId}/move`, {
        method: 'PUT',
        body: {
          listId: destination.droppableId,
          position: destination.index
        }
      });
    } catch (error) {
      console.error('Failed to move task:', error);
      // Revert optimistic update on error
      loadBoard();
    }
  };

  // Create new list
  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardId) return;
    
    setFormErrors({});
    
    if (!createListForm.name.trim()) {
      setFormErrors({ name: 'List name is required' });
      return;
    }

    try {
      setSubmitting(true);
      const response = await apiCall(`/boards/${boardId}/lists`, {
        method: 'POST',
        body: {
          name: createListForm.name.trim()
        }
      });

      // Add new list to board state
      if (board) {
        setBoard({
          ...board,
          lists: [...board.lists, { ...response, tasks: [] }]
        });
      }

      setCreateListForm({ name: '' });
      setIsCreateListModalOpen(false);
    } catch (error) {
      setFormErrors({ submit: error instanceof Error ? error.message : 'Failed to create list' });
    } finally {
      setSubmitting(false);
    }
  };

  // Create new task
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListId) return;
    
    setFormErrors({});
    
    if (!createTaskForm.title.trim()) {
      setFormErrors({ title: 'Task title is required' });
      return;
    }

    try {
      setSubmitting(true);
      const response = await apiCall('/tasks', {
        method: 'POST',
        body: {
          title: createTaskForm.title.trim(),
          description: createTaskForm.description.trim() || undefined,
          listId: selectedListId
        }
      });

      // Add new task to the appropriate list
      if (board) {
        const updatedLists = board.lists.map(list => 
          list.id === selectedListId 
            ? { ...list, tasks: [...(list.tasks || []), response] }
            : list
        );
        setBoard({ ...board, lists: updatedLists });
      }

      setCreateTaskForm({ title: '', description: '' });
      setIsCreateTaskModalOpen(false);
      setSelectedListId(null);
    } catch (error) {
      setFormErrors({ submit: error instanceof Error ? error.message : 'Failed to create task' });
    } finally {
      setSubmitting(false);
    }
  };

  // Open create task modal for specific list
  const openCreateTaskModal = (listId: string) => {
    setSelectedListId(listId);
    setCreateTaskForm({ title: '', description: '' });
    setFormErrors({});
    setIsCreateTaskModalOpen(true);
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-blue-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" role="status" aria-label="Loading"></div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-blue-50">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Board not found</h2>
          <Button onClick={() => navigate(`/projects/${projectId}`)}>
            Back to Project
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button
              variant="icon"
              onClick={() => navigate(`/projects/${projectId}`)}
            >
              <ArrowLeft size={20} />
            </Button>
            <PageHeader
              title={board.name}
              subtitle={board.project?.name}
              className="p-0"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            {/* Filter Status Indicator */}
            {isFiltered && (
              <div className="flex items-center space-x-2 px-3 py-1 bg-blue-50 text-blue-700 rounded-md text-sm">
                <Filter size={14} />
                <span>Filtered ({filteredTasks.length} tasks)</span>
                <button
                  onClick={handleClearFilters}
                  className="text-blue-600 hover:text-blue-800"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Filter and Views Buttons */}
            <Button
              variant="secondary"
              onClick={() => setIsFilterPanelOpen(true)}
              className={isFiltered ? 'bg-blue-50 text-blue-700 border-blue-200' : ''}
            >
              <Filter size={16} className="mr-2" />
              Filters
            </Button>
            
            <Button
              variant="secondary"
              onClick={() => setIsSavedViewsOpen(true)}
            >
              <BookmarkIcon size={16} className="mr-2" />
              Views
            </Button>

            {/* View Toggle */}
            <div className="flex bg-gray-100 rounded-md p-1">
              <button
                onClick={() => setViewType('kanban')}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                  viewType === 'kanban'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <LayoutGrid size={16} className="inline mr-1" />
                Kanban
              </button>
              <button
                onClick={() => setViewType('list')}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                  viewType === 'list'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <ListIcon size={16} className="inline mr-1" />
                List
              </button>
            </div>
            
            <Button onClick={() => setIsCreateListModalOpen(true)}>
              <Plus size={16} className="mr-2" />
              Add List
            </Button>
          </div>
        </div>
      </div>

      {/* Board Content */}
      <div className="flex-1 overflow-hidden">
        {viewType === 'kanban' ? (
          <KanbanView 
            board={board} 
            filteredTasks={isFiltered ? filteredTasks : undefined}
            onDragEnd={handleDragEnd}
            onCreateTask={openCreateTaskModal}
            onTaskClick={openTaskDrawer}
          />
        ) : (
          <ListView 
            board={board}
            filteredTasks={isFiltered ? filteredTasks : undefined}
            onCreateTask={openCreateTaskModal}
            onTaskClick={openTaskDrawer}
          />
        )}
      </div>

      {/* Create List Modal */}
      <Modal
        isOpen={isCreateListModalOpen}
        onClose={() => {
          setIsCreateListModalOpen(false);
          setCreateListForm({ name: '' });
          setFormErrors({});
        }}
        title="Create New List"
        size="sm"
      >
        <Form onSubmit={handleCreateList}>
          <FormField error={formErrors.name}>
            <FormLabel htmlFor="list-name" required>
              List Name
            </FormLabel>
            <FormInput
              id="list-name"
              value={createListForm.name}
              onChange={(e) => setCreateListForm({ name: e.currentTarget.value })}
              placeholder="Enter list name"
              error={!!formErrors.name}
            />
          </FormField>

          {formErrors.submit && (
            <div className="text-red-600 text-sm">{formErrors.submit}</div>
          )}

          <div className="flex justify-end space-x-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsCreateListModalOpen(false);
                setCreateListForm({ name: '' });
                setFormErrors({});
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create List
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Create Task Modal */}
      <Modal
        isOpen={isCreateTaskModalOpen}
        onClose={() => {
          setIsCreateTaskModalOpen(false);
          setSelectedListId(null);
          setCreateTaskForm({ title: '', description: '' });
          setFormErrors({});
        }}
        title="Create New Task"
        size="md"
      >
        <Form onSubmit={handleCreateTask}>
          <FormField error={formErrors.title}>
            <FormLabel htmlFor="task-title" required>
              Task Title
            </FormLabel>
            <FormInput
              id="task-title"
              value={createTaskForm.title}
              onChange={(e) => setCreateTaskForm(prev => ({ ...prev, title: e.currentTarget.value }))}
              placeholder="Enter task title"
              error={!!formErrors.title}
            />
          </FormField>

          <FormField error={formErrors.description}>
            <FormLabel htmlFor="task-description">
              Description
            </FormLabel>
            <FormTextarea
              id="task-description"
              value={createTaskForm.description}
              onChange={(value) => setCreateTaskForm(prev => ({ ...prev, description: value }))}
              placeholder="Enter task description (optional)"
              rows={3}
              error={!!formErrors.description}
              preventFocusLoss={true}
              debugMode={process.env.NODE_ENV === 'development'}
            />
          </FormField>

          {formErrors.submit && (
            <div className="text-red-600 text-sm">{formErrors.submit}</div>
          )}

          <div className="flex justify-end space-x-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsCreateTaskModalOpen(false);
                setSelectedListId(null);
                setCreateTaskForm({ title: '', description: '' });
                setFormErrors({});
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Task
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Task Drawer */}
      <TaskDrawer
        isOpen={isTaskDrawerOpen}
        onClose={closeTaskDrawer}
        task={selectedTask}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        users={users}
        customFields={customFields}
        loading={taskDrawerLoading}
      />

      {/* Filter Panel */}
      <FilterPanel
        isOpen={isFilterPanelOpen}
        onClose={() => setIsFilterPanelOpen(false)}
        filters={filters}
        onFiltersChange={updateFilters}
        onApplyFilters={applyFilters}
        onClearFilters={handleClearFilters}
        onSaveView={handleSaveView}
        users={users}
        customFields={customFields}
        projects={projects}
        boards={boards}
        lists={lists}
        loading={filterLoading}
      />

      {/* Saved Views Manager */}
      <SavedViewsManager
        isOpen={isSavedViewsOpen}
        onClose={() => setIsSavedViewsOpen(false)}
        onApplyView={handleApplyView}
        currentFilters={Object.keys(filters).length > 0 ? filters : undefined}
      />
    </div>
  );
};

// Kanban View Component
interface KanbanViewProps {
  board: BoardWithLists;
  filteredTasks?: Task[];
  onDragEnd: (result: DropResult) => void;
  onCreateTask: (listId: string) => void;
  onTaskClick: (taskId: string) => void;
}

const KanbanView: React.FC<KanbanViewProps> = ({ board, filteredTasks, onDragEnd, onCreateTask, onTaskClick }) => {
  // Create board with filtered tasks if filters are applied
  const displayBoard = filteredTasks ? {
    ...board,
    lists: board.lists.map(list => ({
      ...list,
      tasks: filteredTasks.filter(task => task.listId === list.id)
    }))
  } : board;
  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="h-full overflow-x-auto">
        <div className="flex space-x-4 p-4 h-full min-w-max">
          {displayBoard.lists.map((list) => (
            <div key={list.id} className="flex-shrink-0 w-80">
              <div className="bg-gray-100 rounded-lg h-full flex flex-col">
                {/* List Header */}
                <div className="p-3 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium text-gray-900">{list.name}</h3>
                    <div className="flex items-center space-x-1">
                      <span className="text-sm text-gray-500">
                        {list.tasks?.length || 0}
                      </span>
                      <Button
                        variant="icon"
                        size="sm"
                        onClick={() => onCreateTask(list.id)}
                      >
                        <Plus size={16} />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Tasks */}
                <Droppable droppableId={list.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 p-3 space-y-2 overflow-y-auto ${
                        snapshot.isDraggingOver ? 'bg-blue-50' : ''
                      }`}
                    >
                      {(list.tasks || []).map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`bg-white p-3 rounded-md shadow-sm border border-gray-200 cursor-pointer hover:shadow-md transition-shadow ${
                                snapshot.isDragging ? 'shadow-lg' : ''
                              }`}
                              onClick={() => onTaskClick(task.id)}
                            >
                              <h4 className="font-medium text-gray-900 mb-1">
                                {task.title}
                              </h4>
                              {task.description && (
                                <p className="text-sm text-gray-600 line-clamp-2">
                                  {task.description}
                                </p>
                              )}
                              <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                                <span>{task.status}</span>
                                {task.priority && (
                                  <span className={`px-2 py-1 rounded ${
                                    task.priority === 'HIGH' ? 'bg-red-100 text-red-800' :
                                    task.priority === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                                    'bg-green-100 text-green-800'
                                  }`}>
                                    {task.priority}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DragDropContext>
  );
};

// List View Component
interface ListViewProps {
  board: BoardWithLists;
  filteredTasks?: Task[];
  onCreateTask: (listId: string) => void;
  onTaskClick: (taskId: string) => void;
}

const ListView: React.FC<ListViewProps> = ({ board, filteredTasks, onCreateTask, onTaskClick }) => {
  const allTasks = filteredTasks ? 
    filteredTasks.map(task => {
      const list = board.lists.find(l => l.id === task.listId);
      return { ...task, listName: list?.name || 'Unknown', listId: task.listId };
    }) :
    board.lists.flatMap(list => 
      (list.tasks || []).map(task => ({ ...task, listName: list.name, listId: list.id }))
    );

  return (
    <div className="h-full overflow-auto">
      <div className="p-4">
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Task
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  List
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Priority
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Assignee
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Due Date
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {allTasks.map((task) => (
                <tr key={task.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => onTaskClick(task.id)}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {task.title}
                      </div>
                      {task.description && (
                        <div className="text-sm text-gray-500 truncate max-w-xs">
                          {task.description}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {task.listName}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">
                      {task.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {task.priority && (
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        task.priority === 'HIGH' ? 'bg-red-100 text-red-800' :
                        task.priority === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {task.priority}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {task.assignee?.name || 'Unassigned'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {allTasks.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-4">No tasks in this board yet</p>
              <Button onClick={() => board.lists[0] && onCreateTask(board.lists[0].id)}>
                <Plus size={16} className="mr-2" />
                Create First Task
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};