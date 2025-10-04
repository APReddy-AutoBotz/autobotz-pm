import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../hooks/useApi';
import { Button, DataTable, Modal } from '@autobotz-pm/ui';
import { PageHeader } from '../components/ui/PageHeader';
import { 
  ChartBarIcon, 
  DocumentTextIcon, 
  UserGroupIcon, 
  ClockIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon
} from '@heroicons/react/24/outline';

interface ProductMetric {
  id: string;
  name: string;
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
}

interface Epic {
  id: string;
  title: string;
  status: string;
  progress: number;
  stories: Story[];
  stakeholders: string[];
}

interface Story {
  id: string;
  title: string;
  status: string;
  points: number;
  tasks: Task[];
}

interface Task {
  id: string;
  title: string;
  status: string;
  assignee: string;
  priority: string;
}

interface StakeholderUpdate {
  id: string;
  stakeholder: string;
  lastUpdate: string;
  status: 'pending' | 'sent' | 'acknowledged';
}

const PMDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const api = useApi();
  const [metrics, setMetrics] = useState<ProductMetric[]>([]);
  const [epics, setEpics] = useState<Epic[]>([]);
  const [stakeholderUpdates, setStakeholderUpdates] = useState<StakeholderUpdate[]>([]);
  const [showPRDModal, setShowPRDModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [metricsRes, epicsRes, updatesRes] = await Promise.all([
        api.get('/pm/metrics'),
        api.get('/pm/epics'),
        api.get('/pm/stakeholder-updates')
      ]);
      
      setMetrics(metricsRes.data);
      setEpics(epicsRes.data);
      setStakeholderUpdates(updatesRes.data);
    } catch (error) {
      console.error('Failed to load PM dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generatePRD = async (epicId: string) => {
    try {
      const response = await api.post('/documents/generate', {
        type: 'PRD',
        sourceType: 'epic',
        sourceId: epicId,
        template: 'pm-prd-template'
      });
      
      // Navigate to document editor
      window.location.href = `/documents/${response.data.id}/edit`;
    } catch (error) {
      console.error('Failed to generate PRD:', error);
    }
  };

  const sendStakeholderUpdate = async (updateId: string) => {
    try {
      await api.post(`/pm/stakeholder-updates/${updateId}/send`);
      loadDashboardData(); // Refresh data
    } catch (error) {
      console.error('Failed to send stakeholder update:', error);
    }
  };

  const MetricCard: React.FC<{ metric: ProductMetric }> = ({ metric }) => (
    <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{metric.name}</h3>
          <p className="text-3xl font-bold text-blue-600">{metric.value}</p>
        </div>
        <div className={`flex items-center ${
          metric.trend === 'up' ? 'text-green-600' : 
          metric.trend === 'down' ? 'text-red-600' : 'text-gray-600'
        }`}>
          <span className="text-sm font-medium">
            {metric.change > 0 ? '+' : ''}{metric.change}%
          </span>
        </div>
      </div>
    </div>
  );

  const EpicCard: React.FC<{ epic: Epic }> = ({ epic }) => (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">{epic.title}</h3>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          epic.status === 'completed' ? 'bg-green-100 text-green-800' :
          epic.status === 'in-progress' ? 'bg-blue-100 text-blue-800' :
          'bg-gray-100 text-gray-800'
        }`}>
          {epic.status}
        </span>
      </div>
      
      <div className="mb-4">
        <div className="flex justify-between text-sm text-gray-600 mb-1">
          <span>Progress</span>
          <span>{epic.progress}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${epic.progress}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <UserGroupIcon className="h-4 w-4 text-gray-500" />
          <span className="text-sm text-gray-600">
            {epic.stakeholders.length} stakeholders
          </span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => generatePRD(epic.id)}
        >
          Generate PRD
        </Button>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Manager Dashboard"
        subtitle={`${user?.name}, here's your comprehensive product overview.`}
        className="bg-gradient-to-r from-blue-600 to-blue-800 text-white rounded-lg"
      />

      {/* Product Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Product Backlog */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                <ChartBarIcon className="h-6 w-6 mr-2 text-blue-600" />
                Product Backlog
              </h2>
              <Button
                variant="primary"
                onClick={() => setShowPRDModal(true)}
              >
                Create Epic
              </Button>
            </div>
            
            <div className="space-y-4">
              {epics.map((epic) => (
                <EpicCard key={epic.id} epic={epic} />
              ))}
            </div>
          </div>
        </div>

        {/* Stakeholder Communication */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
              <UserGroupIcon className="h-6 w-6 mr-2 text-blue-600" />
              Stakeholder Updates
            </h2>
            
            <div className="space-y-3">
              {stakeholderUpdates.map((update) => (
                <div key={update.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{update.stakeholder}</p>
                    <p className="text-sm text-gray-600">{update.lastUpdate}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    {update.status === 'pending' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => sendStakeholderUpdate(update.id)}
                      >
                        Send Update
                      </Button>
                    )}
                    {update.status === 'sent' && (
                      <ClockIcon className="h-5 w-5 text-yellow-500" />
                    )}
                    {update.status === 'acknowledged' && (
                      <CheckCircleIcon className="h-5 w-5 text-green-500" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h2>
            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/documents/templates?type=PRD'}
              >
                <DocumentTextIcon className="h-5 w-5 mr-2" />
                Manage PRD Templates
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/analytics?view=product'}
              >
                <ChartBarIcon className="h-5 w-5 mr-2" />
                Product Analytics
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/reports?type=roadmap'}
              >
                <ClockIcon className="h-5 w-5 mr-2" />
                Roadmap Report
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* PRD Generation Modal */}
      <Modal
        isOpen={showPRDModal}
        onClose={() => setShowPRDModal(false)}
        title="Generate Product Requirements Document"
      >
        <div className="space-y-4">
          <p className="text-gray-600">
            Create a new PRD from an epic or start from scratch with a template.
          </p>
          <div className="flex space-x-3">
            <Button
              variant="primary"
              onClick={() => {
                setShowPRDModal(false);
                window.location.href = '/documents/create?type=PRD&template=pm-prd-template';
              }}
            >
              Start from Template
            </Button>
            <Button
              variant="secondary"
              onClick={() => setShowPRDModal(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default PMDashboardPage;