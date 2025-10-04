import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useBrand } from '../hooks/useBrand';
import { DashboardPage } from './_templates/DashboardPage';
import { Card, CardHeader, CardContent, Button, Badge, EmptyState } from '../components/ui';
import AppShell from '../components/layout/AppShell';
import { 
  Plus, 
  FolderOpen, 
  CheckSquare, 
  FileText, 
  Clock, 
  AlertTriangle, 
  TrendingUp, 
  Users,
  Target,
  BarChart3,
  Zap,
  ArrowRight
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const brand = useBrand();
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState({
    kpis: [],
    recentProjects: [],
    myTasks: [],
    teamActivity: []
  });

  useEffect(() => {
    if (isAuthenticated) {
      loadDashboardData();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const loadDashboardData = async () => {
    setLoading(true);
    
    try {
      // Simulate API calls for dashboard data
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setDashboardData({
        kpis: [
          {
            id: 'active-projects',
            label: 'Active Projects',
            value: 12,
            change: { value: 2, trend: 'up', period: 'this month' },
            icon: FolderOpen,
            color: 'default'
          },
          {
            id: 'pending-tasks',
            label: 'Pending Tasks',
            value: 34,
            change: { value: -5, trend: 'down', period: 'this week' },
            icon: CheckSquare,
            color: 'warn'
          },
          {
            id: 'team-members',
            label: 'Team Members',
            value: 8,
            change: { value: 1, trend: 'up', period: 'this month' },
            icon: Users,
            color: 'success'
          },
          {
            id: 'completion-rate',
            label: 'Completion Rate',
            value: '94%',
            change: { value: 3, trend: 'up', period: 'vs last month' },
            icon: TrendingUp,
            color: 'success'
          }
        ],
        recentProjects: [
          { id: 1, name: 'Website Redesign', status: 'active', progress: 75, dueDate: '2024-02-15' },
          { id: 2, name: 'Mobile App Launch', status: 'planning', progress: 25, dueDate: '2024-03-01' },
          { id: 3, name: 'API Integration', status: 'active', progress: 60, dueDate: '2024-02-28' }
        ],
        myTasks: [
          { id: 1, title: 'Review design mockups', priority: 'high', dueDate: '2024-01-15' },
          { id: 2, title: 'Update project timeline', priority: 'medium', dueDate: '2024-01-16' },
          { id: 3, title: 'Team standup meeting', priority: 'low', dueDate: '2024-01-17' }
        ],
        teamActivity: [
          { id: 1, user: 'Sarah Chen', action: 'completed task', item: 'User authentication flow', time: '2 hours ago' },
          { id: 2, user: 'Mike Johnson', action: 'created project', item: 'Q1 Marketing Campaign', time: '4 hours ago' },
          { id: 3, user: 'Lisa Wang', action: 'updated milestone', item: 'Beta Release', time: '6 hours ago' }
        ]
      });
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Render authenticated dashboard
  if (isAuthenticated && user) {
    return (
      <AppShell>
        <DashboardPage
          title={`${user.name}'s Dashboard`}
          subtitle={`Here's what's happening with your projects today`}
          actions={
            <div className="flex gap-3">
              <Button
                variant="secondary"
                onClick={() => navigate('/projects')}
              >
                <FolderOpen className="h-4 w-4 mr-2" />
                View All Projects
              </Button>
              <Button
                onClick={() => navigate('/projects/new')}
              >
                <Plus className="h-4 w-4 mr-2" />
                New Project
              </Button>
            </div>
          }
          kpis={dashboardData.kpis}
          loading={loading}
          leftColumn={
            <>
              {/* My Work Section */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-brand-primary">My Work</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate('/tasks')}
                    >
                      View All
                      <ArrowRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {dashboardData.myTasks.length > 0 ? (
                    <div className="space-y-3">
                      {dashboardData.myTasks.map((task) => (
                        <div key={task.id} className="flex items-center justify-between p-3 bg-brand-surface rounded-lg">
                          <div className="flex items-center space-x-3">
                            <CheckSquare className="h-4 w-4 text-brand-gray" />
                            <div>
                              <p className="text-sm font-medium text-brand-primary">{task.title}</p>
                              <p className="text-xs text-brand-gray">Due {task.dueDate}</p>
                            </div>
                          </div>
                          <Badge 
                            variant={
                              task.priority === 'high' ? 'danger' : 
                              task.priority === 'medium' ? 'warn' : 'default'
                            }
                          >
                            {task.priority}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={CheckSquare}
                      title="No pending tasks"
                      description="You're all caught up! Great work."
                      action={
                        <Button size="sm" onClick={() => navigate('/tasks/new')}>
                          Create Task
                        </Button>
                      }
                    />
                  )}
                </CardContent>
              </Card>

              {/* Recent Projects */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-brand-primary">Recent Projects</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate('/projects')}
                    >
                      View All
                      <ArrowRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {dashboardData.recentProjects.length > 0 ? (
                    <div className="space-y-4">
                      {dashboardData.recentProjects.map((project) => (
                        <div key={project.id} className="p-3 bg-brand-surface rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="text-sm font-medium text-brand-primary">{project.name}</h4>
                            <Badge 
                              variant={project.status === 'active' ? 'success' : 'default'}
                            >
                              {project.status}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex-1 mr-3">
                              <div className="w-full bg-brand-gray/20 rounded-full h-2">
                                <div 
                                  className="bg-brand-accent h-2 rounded-full transition-all duration-300"
                                  style={{ width: `${project.progress}%` }}
                                />
                              </div>
                            </div>
                            <span className="text-xs text-brand-gray">{project.progress}%</span>
                          </div>
                          <p className="text-xs text-brand-gray mt-1">Due {project.dueDate}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={FolderOpen}
                      title="No recent projects"
                      description="Start your first project to see it here."
                      action={
                        <Button size="sm" onClick={() => navigate('/projects/new')}>
                          Create Project
                        </Button>
                      }
                    />
                  )}
                </CardContent>
              </Card>
            </>
          }
          rightColumn={
            <>
              {/* Team Activity */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-brand-primary">Team Activity</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate('/activity')}
                    >
                      View All
                      <ArrowRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {dashboardData.teamActivity.length > 0 ? (
                    <div className="space-y-4">
                      {dashboardData.teamActivity.map((activity) => (
                        <div key={activity.id} className="flex items-start space-x-3">
                          <div className="w-8 h-8 bg-brand-accent/10 rounded-full flex items-center justify-center flex-shrink-0">
                            <Users className="h-4 w-4 text-brand-accent" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-brand-primary">
                              <span className="font-medium">{activity.user}</span>{' '}
                              {activity.action}{' '}
                              <span className="font-medium">{activity.item}</span>
                            </p>
                            <p className="text-xs text-brand-gray">{activity.time}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={Users}
                      title="No recent activity"
                      description="Team activity will appear here as work progresses."
                    />
                  )}
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <h3 className="text-lg font-semibold text-brand-primary">Quick Actions</h3>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      variant="secondary"
                      className="h-auto p-4 flex-col"
                      onClick={() => navigate('/projects/new')}
                    >
                      <FolderOpen className="h-6 w-6 mb-2" />
                      <span className="text-xs">New Project</span>
                    </Button>
                    <Button
                      variant="secondary"
                      className="h-auto p-4 flex-col"
                      onClick={() => navigate('/tasks/new')}
                    >
                      <CheckSquare className="h-6 w-6 mb-2" />
                      <span className="text-xs">Add Task</span>
                    </Button>
                    <Button
                      variant="secondary"
                      className="h-auto p-4 flex-col"
                      onClick={() => navigate('/docs/new')}
                    >
                      <FileText className="h-6 w-6 mb-2" />
                      <span className="text-xs">New Doc</span>
                    </Button>
                    <Button
                      variant="secondary"
                      className="h-auto p-4 flex-col"
                      onClick={() => navigate('/reports')}
                    >
                      <BarChart3 className="h-6 w-6 mb-2" />
                      <span className="text-xs">View Reports</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          }
        />
      </AppShell>
    );
  }

  // Render simple landing page for unauthenticated users
  return (
    <div className="min-h-screen bg-brand-paper">
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-brand-primary mb-6">
            {brand.APP_NAME}
          </h1>
          <p className="text-xl text-brand-gray mb-8 max-w-2xl mx-auto">
            {brand.TAGLINE}
          </p>
          <p className="text-lg text-brand-gray mb-12 max-w-3xl mx-auto">
            {brand.DESCRIPTION}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16">
            <Button
              size="lg"
              onClick={() => navigate('/register')}
            >
              <Zap className="h-5 w-5 mr-2" />
              Get Started Free
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => navigate('/login')}
            >
              Sign In
              <ArrowRight className="h-5 w-5 ml-2" />
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {brand.FEATURES.highlights.map((feature, index) => (
              <Card key={`feature-${feature.slice(0, 20)}-${index}`}>
                <CardContent className="p-6 text-center">
                  <div className="w-12 h-12 bg-brand-accent/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                    {index === 0 && <Target className="h-6 w-6 text-brand-accent" />}
                    {index === 1 && <Users className="h-6 w-6 text-brand-accent" />}
                    {index === 2 && <BarChart3 className="h-6 w-6 text-brand-accent" />}
                  </div>
                  <p className="text-brand-primary font-medium">{feature}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};