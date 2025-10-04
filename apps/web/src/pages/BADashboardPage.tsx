import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../hooks/useApi';
import { Button, DataTable, Modal } from '@autobotz-pm/ui';
import { PageHeader } from '../components/ui/PageHeader';
import { 
  DocumentCheckIcon,
  UserGroupIcon,
  ClipboardDocumentListIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon
} from '@heroicons/react/24/outline';

interface RequirementTraceability {
  id: string;
  requirement: string;
  source: string;
  status: 'draft' | 'approved' | 'implemented' | 'tested';
  stakeholder: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  linkedTasks: number;
}

interface StakeholderRequirement {
  id: string;
  stakeholder: string;
  requirement: string;
  status: 'pending' | 'approved' | 'rejected' | 'clarification';
  submittedDate: string;
  priority: string;
}

interface GapAnalysis {
  id: string;
  area: string;
  currentState: string;
  desiredState: string;
  gap: string;
  impact: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
  recommendations: string[];
}

interface BAMetric {
  id: string;
  name: string;
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
}

const BADashboardPage: React.FC = () => {
  const { user } = useAuth();
  const api = useApi();
  const [metrics, setMetrics] = useState<BAMetric[]>([]);
  const [traceabilityMatrix, setTraceabilityMatrix] = useState<RequirementTraceability[]>([]);
  const [stakeholderRequirements, setStakeholderRequirements] = useState<StakeholderRequirement[]>([]);
  const [gapAnalysis, setGapAnalysis] = useState<GapAnalysis[]>([]);
  const [showBRDModal, setShowBRDModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [metricsRes, traceabilityRes, requirementsRes, gapRes] = await Promise.all([
        api.get('/ba/metrics'),
        api.get('/ba/traceability-matrix'),
        api.get('/ba/stakeholder-requirements'),
        api.get('/ba/gap-analysis')
      ]);
      
      setMetrics(metricsRes.data);
      setTraceabilityMatrix(traceabilityRes.data);
      setStakeholderRequirements(requirementsRes.data);
      setGapAnalysis(gapRes.data);
    } catch (error) {
      console.error('Failed to load BA dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateBRD = async (requirementIds: string[]) => {
    try {
      const response = await api.post('/documents/generate', {
        type: 'BRD',
        sourceType: 'requirements',
        sourceIds: requirementIds,
        template: 'ba-brd-template'
      });
      
      window.location.href = `/documents/${response.data.id}/edit`;
    } catch (error) {
      console.error('Failed to generate BRD:', error);
    }
  };

  const approveRequirement = async (requirementId: string) => {
    try {
      await api.post(`/ba/stakeholder-requirements/${requirementId}/approve`);
      loadDashboardData();
    } catch (error) {
      console.error('Failed to approve requirement:', error);
    }
  };

  const requestClarification = async (requirementId: string, message: string) => {
    try {
      await api.post(`/ba/stakeholder-requirements/${requirementId}/clarification`, {
        message
      });
      loadDashboardData();
    } catch (error) {
      console.error('Failed to request clarification:', error);
    }
  };

  const MetricCard: React.FC<{ metric: BAMetric }> = ({ metric }) => (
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

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return <CheckCircleIcon className="h-5 w-5 text-green-500" />;
      case 'rejected':
        return <XCircleIcon className="h-5 w-5 text-red-500" />;
      case 'pending':
        return <ClockIcon className="h-5 w-5 text-yellow-500" />;
      case 'clarification':
        return <ExclamationTriangleIcon className="h-5 w-5 text-orange-500" />;
      default:
        return <ClockIcon className="h-5 w-5 text-gray-500" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-blue-100 text-blue-800';
      case 'low':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const traceabilityColumns = [
    {
      key: 'requirement',
      header: 'Requirement',
      render: (item: RequirementTraceability) => (
        <div>
          <p className="font-medium text-gray-900">{item.requirement}</p>
          <p className="text-sm text-gray-500">Source: {item.source}</p>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: RequirementTraceability) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          item.status === 'implemented' ? 'bg-green-100 text-green-800' :
          item.status === 'approved' ? 'bg-blue-100 text-blue-800' :
          item.status === 'tested' ? 'bg-purple-100 text-purple-800' :
          'bg-gray-100 text-gray-800'
        }`}>
          {item.status}
        </span>
      )
    },
    {
      key: 'stakeholder',
      header: 'Stakeholder',
      render: (item: RequirementTraceability) => item.stakeholder
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (item: RequirementTraceability) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(item.priority)}`}>
          {item.priority}
        </span>
      )
    },
    {
      key: 'linkedTasks',
      header: 'Linked Tasks',
      render: (item: RequirementTraceability) => (
        <span className="text-sm text-gray-600">{item.linkedTasks} tasks</span>
      )
    }
  ];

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
        title="Business Analyst Dashboard"
        subtitle={`${user?.name}, manage requirements and stakeholder communications effectively.`}
        className="bg-gradient-to-r from-blue-600 to-blue-800 text-white rounded-lg"
      />

      {/* BA Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Requirements Traceability Matrix */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                <ClipboardDocumentListIcon className="h-6 w-6 mr-2 text-blue-600" />
                Requirements Traceability Matrix
              </h2>
              <Button
                variant="primary"
                onClick={() => setShowBRDModal(true)}
              >
                Generate BRD
              </Button>
            </div>
            
            <DataTable
              data={traceabilityMatrix}
              columns={traceabilityColumns}
              searchable
              sortable
            />
          </div>
        </div>

        {/* Stakeholder Requirements */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
              <UserGroupIcon className="h-6 w-6 mr-2 text-blue-600" />
              Stakeholder Requirements
            </h2>
            
            <div className="space-y-3">
              {stakeholderRequirements.slice(0, 5).map((req) => (
                <div key={req.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{req.stakeholder}</p>
                      <p className="text-sm text-gray-600 mt-1">{req.requirement}</p>
                      <p className="text-xs text-gray-500 mt-1">{req.submittedDate}</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      {getStatusIcon(req.status)}
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(req.priority)}`}>
                        {req.priority}
                      </span>
                    </div>
                  </div>
                  
                  {req.status === 'pending' && (
                    <div className="flex space-x-2 mt-3">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => approveRequirement(req.id)}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => requestClarification(req.id, 'Please provide more details')}
                      >
                        Clarify
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Gap Analysis */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
              <ExclamationTriangleIcon className="h-6 w-6 mr-2 text-orange-600" />
              Gap Analysis
            </h2>
            
            <div className="space-y-3">
              {gapAnalysis.slice(0, 3).map((gap) => (
                <div key={gap.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-gray-900">{gap.area}</h3>
                    <div className="flex space-x-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        gap.impact === 'high' ? 'bg-red-100 text-red-800' :
                        gap.impact === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {gap.impact} impact
                      </span>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        gap.effort === 'high' ? 'bg-red-100 text-red-800' :
                        gap.effort === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {gap.effort} effort
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{gap.gap}</p>
                  <div className="text-xs text-gray-500">
                    <p><strong>Current:</strong> {gap.currentState}</p>
                    <p><strong>Desired:</strong> {gap.desiredState}</p>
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
                onClick={() => window.location.href = '/documents/templates?type=BRD'}
              >
                <DocumentCheckIcon className="h-5 w-5 mr-2" />
                Manage BRD Templates
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/analytics?view=requirements'}
              >
                <ClipboardDocumentListIcon className="h-5 w-5 mr-2" />
                Requirements Analytics
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/reports?type=stakeholder'}
              >
                <UserGroupIcon className="h-5 w-5 mr-2" />
                Stakeholder Report
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* BRD Generation Modal */}
      <Modal
        isOpen={showBRDModal}
        onClose={() => setShowBRDModal(false)}
        title="Generate Business Requirements Document"
      >
        <div className="space-y-4">
          <p className="text-gray-600">
            Create a new BRD from approved requirements or start from scratch with a template.
          </p>
          <div className="flex space-x-3">
            <Button
              variant="primary"
              onClick={() => {
                setShowBRDModal(false);
                const approvedReqs = traceabilityMatrix
                  .filter(req => req.status === 'approved')
                  .map(req => req.id);
                generateBRD(approvedReqs);
              }}
            >
              From Approved Requirements
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowBRDModal(false);
                window.location.href = '/documents/create?type=BRD&template=ba-brd-template';
              }}
            >
              Start from Template
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowBRDModal(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BADashboardPage;