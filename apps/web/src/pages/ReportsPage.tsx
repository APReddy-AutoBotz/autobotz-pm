import React, { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { DataTable, DataTableColumn, Modal, Form, FormField, FormLabel, FormSelect } from '@autobotz-pm/ui';
import { DashboardPage, type KPITile } from './_templates/DashboardPage';
import { Card, CardHeader, CardContent, Badge, Tabs, TabsList, TabsTrigger, TabsContent, Button } from '../components/ui';
import { 
  BarChart3, 
  TrendingUp, 
  AlertTriangle, 
  Clock, 
  CheckCircle, 
  XCircle,
  Download,
  RefreshCw,
  Calendar,
  Filter,
  Users,
  Target
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate?: string;
  assignee?: {
    id: string;
    name: string;
    email: string;
  };
  project: {
    id: string;
    name: string;
  };
  board: {
    id: string;
    name: string;
  };
  list: {
    id: string;
    name: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface ReportSummary {
  totalTasks: number;
  overdueTasks: number;
  completedTasks: number;
  blockedTasks: number;
  thisWeekTasks: number;
  tasksByStatus: Record<string, number>;
  tasksByPriority: Record<string, number>;
  tasksByProject: Record<string, number>;
  completionRate: number;
  averageCompletionTime: number;
}

interface ReportFilters {
  projectId?: string;
  assigneeId?: string;
  priority?: string;
  dateFrom?: string;
  dateTo?: string;
  weekOffset?: number;
}

interface Project {
  id: string;
  name: string;
}

interface User {
  id: string;
  name: string;
  email: string;
}

export const ReportsPage: React.FC = () => {
  const { apiCall } = useApi();
  
  const [activeReport, setActiveReport] = useState<'overdue' | 'weekly' | 'blocked' | 'summary'>('summary');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Data states
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [reportTasks, setReportTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  
  // Filter states
  const [filters, setFilters] = useState<ReportFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);

  // Load initial data
  useEffect(() => {
    loadProjects();
    loadUsers();
    loadSummary();
  }, []);

  // Load report data when active report or filters change
  useEffect(() => {
    if (activeReport !== 'summary') {
      loadReportData();
    }
  }, [activeReport, filters, weekOffset]);

  // Show loading state if summary is required but not loaded
  if (activeReport === 'summary' && !summary && loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg">Loading reports...</div>
          </div>
        </div>
      </div>
    );
  }

  const loadProjects = async () => {
    try {
      const response = await apiCall('/projects');
      setProjects(response.data || []);
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await apiCall('/organizations/current/members');
      setUsers(response.data || []);
    } catch (err) {
      console.error('Failed to load users:', err);
    }
  };

  const loadSummary = async () => {
    try {
      setLoading(true);
      const response = await apiCall('/reports/summary');
      setSummary(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load summary');
    } finally {
      setLoading(false);
    }
  };

  const loadReportData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      let endpoint = `/reports/${activeReport}`;
      const queryParams = new URLSearchParams();
      
      // Add filters to query params
      Object.entries(filters).forEach(([key, value]) => {
        if (value) {
          queryParams.append(key, value.toString());
        }
      });
      
      // Add week offset for weekly reports
      if (activeReport === 'weekly') {
        queryParams.append('weekOffset', weekOffset.toString());
      }
      
      if (queryParams.toString()) {
        endpoint += `?${queryParams.toString()}`;
      }
      
      const response = await apiCall(endpoint);
      setReportTasks(response.data?.tasks || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report data');
    } finally {
      setLoading(false);
    }
  };

  const handleExportReport = async (format: 'csv' | 'json') => {
    try {
      setLoading(true);
      
      const exportData = {
        reportType: activeReport,
        filters,
        weekOffset: activeReport === 'weekly' ? weekOffset : undefined,
        tasks: reportTasks,
        summary: activeReport === 'summary' ? summary : undefined,
        generatedAt: new Date().toISOString(),
      };
      
      if (format === 'csv') {
        // Convert to CSV
        const csvContent = convertToCSV(reportTasks);
        downloadFile(csvContent, `${activeReport}-report.csv`, 'text/csv');
      } else {
        // Export as JSON
        const jsonContent = JSON.stringify(exportData, null, 2);
        downloadFile(jsonContent, `${activeReport}-report.json`, 'application/json');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export report');
    } finally {
      setLoading(false);
    }
  };

  const convertToCSV = (tasks: Task[]): string => {
    const headers = [
      'ID', 'Title', 'Status', 'Priority', 'Due Date', 'Assignee', 
      'Project', 'Board', 'List', 'Created At', 'Updated At'
    ];
    
    const rows = tasks.map(task => [
      task.id,
      task.title,
      task.status,
      task.priority,
      task.dueDate || '',
      task.assignee?.name || '',
      task.project.name,
      task.board.name,
      task.list.name,
      task.createdAt,
      task.updatedAt
    ]);
    
    return [headers, ...rows].map(row => 
      row.map(field => `"${field.toString().replace(/"/g, '""')}"`).join(',')
    ).join('\n');
  };

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getWeekLabel = (offset: number): string => {
    if (offset === 0) return 'This Week';
    if (offset === -1) return 'Last Week';
    if (offset === 1) return 'Next Week';
    if (offset < 0) return `${Math.abs(offset)} weeks ago`;
    return `${offset} weeks from now`;
  };

  const taskColumns: DataTableColumn<Task>[] = [
    {
      key: 'title',
      title: 'Task',
      sortable: true,
      filterable: true,
      render: (title: string, task: Task) => (
        <div>
          <div className="font-medium text-gray-900">{title}</div>
          <div className="text-sm text-gray-500">{task.project.name} / {task.board.name}</div>
        </div>
      ),
    },
    {
      key: 'status',
      title: 'Status',
      sortable: true,
      render: (status: string) => (
        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
          status === 'DONE' ? 'bg-green-100 text-green-800' :
          status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-800' :
          status === 'BLOCKED' ? 'bg-red-100 text-red-800' :
          'bg-gray-100 text-gray-800'
        }`}>
          {status.replace('_', ' ')}
        </span>
      ),
    },
    {
      key: 'priority',
      title: 'Priority',
      sortable: true,
      render: (priority: string) => (
        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
          priority === 'URGENT' ? 'bg-red-100 text-red-800' :
          priority === 'HIGH' ? 'bg-orange-100 text-orange-800' :
          priority === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
          'bg-gray-100 text-gray-800'
        }`}>
          {priority}
        </span>
      ),
    },
    {
      key: 'assignee',
      title: 'Assignee',
      render: (assignee?: { name: string }) => assignee?.name || 'Unassigned',
    },
    {
      key: 'dueDate',
      title: 'Due Date',
      sortable: true,
      render: (dueDate?: string) => {
        if (!dueDate) return '-';
        const date = new Date(dueDate);
        const isOverdue = date < new Date();
        return (
          <span className={isOverdue ? 'text-red-600 font-medium' : 'text-gray-900'}>
            {date.toLocaleDateString()}
          </span>
        );
      },
    },
  ];



  // Prepare breadcrumbs
  const breadcrumbs = [
    { label: 'Reports', href: '/app/reports' }
  ];

  // Prepare KPI tiles for summary view
  const kpis: KPITile[] = summary ? [
    {
      id: 'total-tasks',
      label: 'Total Tasks',
      value: (summary?.totalTasks || 0),
      icon: Target,
      color: 'default'
    },
    {
      id: 'overdue-tasks',
      label: 'Overdue Tasks',
      value: (summary?.overdueTasks || 0),
      icon: AlertTriangle,
      color: 'danger'
    },
    {
      id: 'completed-tasks',
      label: 'Completed Tasks',
      value: (summary?.completedTasks || 0),
      icon: CheckCircle,
      color: 'success'
    },
    {
      id: 'completion-rate',
      label: 'Completion Rate',
      value: `${(summary.completionRate || 0).toFixed(1)}%`,
      icon: TrendingUp,
      color: 'success'
    }
  ] : [];

  // Prepare actions
  const actions = (
    <div className="flex items-center gap-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setShowFilters(true)}
        leftIcon={Filter}
      >
        Filters
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => activeReport === 'summary' ? loadSummary() : loadReportData()}
        disabled={loading}
        leftIcon={RefreshCw}
      >
        Refresh
      </Button>
      {activeReport !== 'summary' && (
        <div className="flex items-center gap-1 border border-brand-gray/30 rounded-lg p-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleExportReport('csv')}
            disabled={loading || reportTasks.length === 0}
            className="text-xs"
          >
            CSV
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleExportReport('json')}
            disabled={loading || reportTasks.length === 0}
            className="text-xs"
          >
            JSON
          </Button>
        </div>
      )}
    </div>
  );

  // Prepare left column content
  const leftColumn = activeReport === 'summary' && summary ? (
    <>
      <Card variant="elevated">
        <CardHeader>
          <h3 className="text-lg font-semibold text-brand-primary">Tasks by Status</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Object.entries(summary.tasksByStatus).map(([status, count]) => (
              <div key={status} className="flex justify-between items-center">
                <span className="text-sm text-brand-gray">{status.replace('_', ' ')}</span>
                <Badge variant="secondary">{count}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      
      <Card variant="elevated">
        <CardHeader>
          <h3 className="text-lg font-semibold text-brand-primary">Tasks by Priority</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Object.entries(summary.tasksByPriority).map(([priority, count]) => (
              <div key={priority} className="flex justify-between items-center">
                <span className="text-sm text-brand-gray">{priority}</span>
                <Badge variant={priority === 'URGENT' ? 'danger' : priority === 'HIGH' ? 'warn' : 'secondary'}>
                  {count}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  ) : null;

  // Prepare right column content
  const rightColumn = activeReport === 'summary' && summary ? (
    <Card variant="elevated">
      <CardHeader>
        <h3 className="text-lg font-semibold text-brand-primary">Top Projects</h3>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {Object.entries(summary.tasksByProject).slice(0, 5).map(([project, count]) => (
            <div key={project} className="flex justify-between items-center">
              <span className="text-sm text-brand-gray truncate">{project}</span>
              <Badge variant="secondary">{count}</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  ) : null;

  // Prepare full width content for task reports
  const fullWidth = activeReport !== 'summary' ? (
    <Card variant="elevated">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-brand-primary">
              {activeReport === 'overdue' && 'Overdue Tasks'}
              {activeReport === 'weekly' && `Weekly Tasks - ${getWeekLabel(weekOffset)}`}
              {activeReport === 'blocked' && 'Blocked Tasks'}
            </h3>
            <p className="text-sm text-brand-gray mt-1">
              {reportTasks.length} task{reportTasks.length !== 1 ? 's' : ''} found
            </p>
          </div>
          
          {activeReport === 'weekly' && (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setWeekOffset(prev => prev - 1)}
              >
                Previous Week
              </Button>
              <span className="text-sm font-medium text-brand-gray px-3">
                {getWeekLabel(weekOffset)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setWeekOffset(prev => prev + 1)}
              >
                Next Week
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <DataTable
          data={reportTasks}
          columns={taskColumns}
          loading={loading}
          emptyMessage={`No ${activeReport} tasks found`}
          pagination={{ pageSize: 20, showPagination: true }}
        />
      </CardContent>
    </Card>
  ) : null;

  return (
    <DashboardPage
      title="Reports & Analytics"
      subtitle="Track project progress and team performance with detailed reports and analytics"
      breadcrumbs={breadcrumbs}
      actions={actions}
      kpis={activeReport === 'summary' ? kpis : []}
      leftColumn={leftColumn}
      rightColumn={rightColumn}
      fullWidth={
        <>
          {/* Report Navigation Tabs */}
          <Card variant="elevated">
            <CardContent className="p-0">
              <Tabs value={activeReport} onValueChange={(value) => setActiveReport(value as any)}>
                <TabsList className="w-full">
                  <TabsTrigger value="summary" className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4" />
                    Summary
                  </TabsTrigger>
                  <TabsTrigger value="overdue" className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Overdue Tasks
                  </TabsTrigger>
                  <TabsTrigger value="weekly" className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Weekly Report
                  </TabsTrigger>
                  <TabsTrigger value="blocked" className="flex items-center gap-2">
                    <XCircle className="w-4 h-4" />
                    Blocked Tasks
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </CardContent>
          </Card>

          {/* Error Display */}
          {error && (
            <Card variant="elevated" className="border-state-danger/20 bg-state-danger/5">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-state-danger">{error}</div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setError(null)}
                    className="text-state-danger hover:text-state-danger"
                  >
                    Dismiss
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {fullWidth}
        </>
      }
      loading={loading}
    >
      {/* Filters Modal */}
      <Modal
        isOpen={showFilters}
        onClose={() => setShowFilters(false)}
        title="Report Filters"
      >
        <Form onSubmit={(e) => {
          e.preventDefault();
          setShowFilters(false);
          if (activeReport !== 'summary') {
            loadReportData();
          }
        }}>
          <FormField>
            <FormLabel>Project</FormLabel>
            <FormSelect
              value={filters.projectId || ''}
              onChange={(e) => setFilters(prev => ({ ...prev, projectId: e.currentTarget.value || undefined }))}
            >
              <option value="">All Projects</option>
              {projects.map(project => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </FormSelect>
          </FormField>

          <FormField>
            <FormLabel>Assignee</FormLabel>
            <FormSelect
              value={filters.assigneeId || ''}
              onChange={(e) => setFilters(prev => ({ ...prev, assigneeId: e.currentTarget.value || undefined }))}
            >
              <option value="">All Assignees</option>
              {users.map(user => (
                <option key={user.id} value={user.id}>{user.name}</option>
              ))}
            </FormSelect>
          </FormField>

          <FormField>
            <FormLabel>Priority</FormLabel>
            <FormSelect
              value={filters.priority || ''}
              onChange={(e) => setFilters(prev => ({ ...prev, priority: e.currentTarget.value || undefined }))}
            >
              <option value="">All Priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </FormSelect>
          </FormField>

          <div className="flex justify-end space-x-3 mt-6">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFilters({});
                setShowFilters(false);
                if (activeReport !== 'summary') {
                  loadReportData();
                }
              }}
            >
              Clear Filters
            </Button>
            <Button type="submit">
              Apply Filters
            </Button>
          </div>
        </Form>
      </Modal>
    </DashboardPage>
  );
};