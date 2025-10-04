import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../hooks/useApi';
import { Button, DataTable, Modal } from '@autobotz-pm/ui';
import { PageHeader } from '../components/ui/PageHeader';
import { 
  Cog6ToothIcon,
  ChartBarIcon,
  ExclamationTriangleIcon,
  ClockIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  DocumentTextIcon,
  CurrencyDollarIcon
} from '@heroicons/react/24/outline';

interface ProcessMetric {
  id: string;
  name: string;
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
  unit?: string;
}

interface WorkflowEfficiency {
  id: string;
  processName: string;
  cycleTime: number;
  leadTime: number;
  throughput: number;
  efficiency: number;
  bottlenecks: string[];
  status: 'optimal' | 'needs-attention' | 'critical';
}

interface ProcessBottleneck {
  id: string;
  process: string;
  stage: string;
  impact: 'low' | 'medium' | 'high';
  waitTime: number;
  frequency: number;
  recommendations: string[];
}

interface ProcessOptimization {
  id: string;
  process: string;
  currentEfficiency: number;
  proposedEfficiency: number;
  estimatedROI: number;
  implementationEffort: 'low' | 'medium' | 'high';
  recommendations: string[];
  priority: 'low' | 'medium' | 'high';
}

const ProcessAnalystDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const api = useApi();
  const [metrics, setMetrics] = useState<ProcessMetric[]>([]);
  const [workflowEfficiency, setWorkflowEfficiency] = useState<WorkflowEfficiency[]>([]);
  const [bottlenecks, setBottlenecks] = useState<ProcessBottleneck[]>([]);
  const [optimizations, setOptimizations] = useState<ProcessOptimization[]>([]);
  const [showPDDModal, setShowPDDModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [metricsRes, efficiencyRes, bottlenecksRes, optimizationsRes] = await Promise.all([
        api.get('/process-analyst/metrics'),
        api.get('/process-analyst/workflow-efficiency'),
        api.get('/process-analyst/bottlenecks'),
        api.get('/process-analyst/optimizations')
      ]);
      
      setMetrics(metricsRes.data);
      setWorkflowEfficiency(efficiencyRes.data);
      setBottlenecks(bottlenecksRes.data);
      setOptimizations(optimizationsRes.data);
    } catch (error) {
      console.error('Failed to load Process Analyst dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generatePDD = async (processId: string) => {
    try {
      const response = await api.post('/documents/generate', {
        type: 'PDD',
        sourceType: 'process',
        sourceId: processId,
        template: 'process-pdd-template'
      });
      
      window.location.href = `/documents/${response.data.id}/edit`;
    } catch (error) {
      console.error('Failed to generate PDD:', error);
    }
  };

  const implementOptimization = async (optimizationId: string) => {
    try {
      await api.post(`/process-analyst/optimizations/${optimizationId}/implement`);
      loadDashboardData();
    } catch (error) {
      console.error('Failed to implement optimization:', error);
    }
  };

  const MetricCard: React.FC<{ metric: ProcessMetric }> = ({ metric }) => (
    <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-500">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{metric.name}</h3>
          <p className="text-3xl font-bold text-green-600">
            {metric.value}{metric.unit || ''}
          </p>
        </div>
        <div className={`flex items-center ${
          metric.trend === 'up' ? 'text-green-600' : 
          metric.trend === 'down' ? 'text-red-600' : 'text-gray-600'
        }`}>
          {metric.trend === 'up' && <ArrowTrendingUpIcon className="h-5 w-5 mr-1" />}
          {metric.trend === 'down' && <ArrowTrendingDownIcon className="h-5 w-5 mr-1" />}
          <span className="text-sm font-medium">
            {metric.change > 0 ? '+' : ''}{metric.change}%
          </span>
        </div>
      </div>
    </div>
  );

  const getEfficiencyColor = (efficiency: number) => {
    if (efficiency >= 80) return 'text-green-600';
    if (efficiency >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'optimal':
        return 'bg-green-100 text-green-800';
      case 'needs-attention':
        return 'bg-yellow-100 text-yellow-800';
      case 'critical':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const workflowColumns = [
    {
      key: 'processName',
      header: 'Process',
      render: (item: WorkflowEfficiency) => (
        <div>
          <p className="font-medium text-gray-900">{item.processName}</p>
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
            {item.status}
          </span>
        </div>
      )
    },
    {
      key: 'efficiency',
      header: 'Efficiency',
      render: (item: WorkflowEfficiency) => (
        <span className={`font-semibold ${getEfficiencyColor(item.efficiency)}`}>
          {item.efficiency}%
        </span>
      )
    },
    {
      key: 'cycleTime',
      header: 'Cycle Time',
      render: (item: WorkflowEfficiency) => `${item.cycleTime}h`
    },
    {
      key: 'throughput',
      header: 'Throughput',
      render: (item: WorkflowEfficiency) => `${item.throughput}/day`
    },
    {
      key: 'bottlenecks',
      header: 'Bottlenecks',
      render: (item: WorkflowEfficiency) => (
        <span className="text-sm text-gray-600">
          {item.bottlenecks.length} identified
        </span>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: WorkflowEfficiency) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => generatePDD(item.id)}
        >
          Generate PDD
        </Button>
      )
    }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Process Analyst Dashboard"
        subtitle={`${user?.name}, optimize workflows and identify process improvements.`}
        className="bg-gradient-to-r from-green-600 to-green-800 text-white rounded-lg"
      />

      {/* Process Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Workflow Efficiency */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                <Cog6ToothIcon className="h-6 w-6 mr-2 text-green-600" />
                Workflow Efficiency Metrics
              </h2>
              <Button
                variant="primary"
                onClick={() => setShowPDDModal(true)}
              >
                Create Process Map
              </Button>
            </div>
            
            <DataTable
              data={workflowEfficiency}
              columns={workflowColumns}
              searchable
              sortable
            />
          </div>
        </div>

        {/* Process Bottlenecks & Optimizations */}
        <div className="space-y-6">
          {/* Bottlenecks */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
              <ExclamationTriangleIcon className="h-6 w-6 mr-2 text-orange-600" />
              Process Bottlenecks
            </h2>
            
            <div className="space-y-3">
              {bottlenecks.slice(0, 5).map((bottleneck) => (
                <div key={bottleneck.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-gray-900">{bottleneck.process}</h3>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      bottleneck.impact === 'high' ? 'bg-red-100 text-red-800' :
                      bottleneck.impact === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {bottleneck.impact} impact
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>Stage:</strong> {bottleneck.stage}
                  </p>
                  <div className="flex items-center space-x-4 text-xs text-gray-500">
                    <span className="flex items-center">
                      <ClockIcon className="h-4 w-4 mr-1" />
                      {bottleneck.waitTime}h wait
                    </span>
                    <span>{bottleneck.frequency}x/week</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Process Optimizations */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
              <ArrowTrendingUpIcon className="h-6 w-6 mr-2 text-blue-600" />
              Optimization Opportunities
            </h2>
            
            <div className="space-y-3">
              {optimizations.slice(0, 3).map((optimization) => (
                <div key={optimization.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-gray-900">{optimization.process}</h3>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(optimization.priority)}`}>
                      {optimization.priority} priority
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div>
                      <p className="text-xs text-gray-500">Current Efficiency</p>
                      <p className={`font-semibold ${getEfficiencyColor(optimization.currentEfficiency)}`}>
                        {optimization.currentEfficiency}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Proposed Efficiency</p>
                      <p className={`font-semibold ${getEfficiencyColor(optimization.proposedEfficiency)}`}>
                        {optimization.proposedEfficiency}%
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <CurrencyDollarIcon className="h-4 w-4 text-green-500" />
                      <span className="text-sm text-green-600 font-medium">
                        ${optimization.estimatedROI.toLocaleString()} ROI
                      </span>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => implementOptimization(optimization.id)}
                    >
                      Implement
                    </Button>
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
                onClick={() => window.location.href = '/documents/templates?type=PDD'}
              >
                <DocumentTextIcon className="h-5 w-5 mr-2" />
                Manage PDD Templates
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/analytics?view=process'}
              >
                <ChartBarIcon className="h-5 w-5 mr-2" />
                Process Analytics
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/reports?type=efficiency'}
              >
                <Cog6ToothIcon className="h-5 w-5 mr-2" />
                Efficiency Report
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* PDD Generation Modal */}
      <Modal
        isOpen={showPDDModal}
        onClose={() => setShowPDDModal(false)}
        title="Generate Process Definition Document"
      >
        <div className="space-y-4">
          <p className="text-gray-600">
            Create a new PDD from process analysis or start from scratch with a template.
          </p>
          <div className="flex space-x-3">
            <Button
              variant="primary"
              onClick={() => {
                setShowPDDModal(false);
                const criticalProcesses = workflowEfficiency
                  .filter(wf => wf.status === 'critical')
                  .map(wf => wf.id);
                if (criticalProcesses.length > 0) {
                  generatePDD(criticalProcesses[0]);
                } else {
                  window.location.href = '/documents/create?type=PDD&template=process-pdd-template';
                }
              }}
            >
              From Critical Process
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowPDDModal(false);
                window.location.href = '/documents/create?type=PDD&template=process-pdd-template';
              }}
            >
              Start from Template
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowPDDModal(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ProcessAnalystDashboardPage;