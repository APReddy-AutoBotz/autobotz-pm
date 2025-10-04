import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../hooks/useApi';
import { Button, DataTable, Modal } from '@autobotz-pm/ui';
import { PageHeader } from '../components/ui/PageHeader';
import { 
  CpuChipIcon,
  ShieldCheckIcon,
  ExclamationTriangleIcon,
  ChartBarIcon,
  DocumentTextIcon,
  ServerIcon,
  CloudIcon,
  BugAntIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline';

interface ArchitectureMetric {
  id: string;
  name: string;
  value: number | string;
  change: number;
  trend: 'up' | 'down' | 'stable';
  status: 'healthy' | 'warning' | 'critical';
}

interface SystemHealth {
  id: string;
  system: string;
  status: 'healthy' | 'degraded' | 'down';
  uptime: number;
  responseTime: number;
  errorRate: number;
  lastCheck: string;
  dependencies: string[];
}

interface TechnicalDebt {
  id: string;
  component: string;
  type: 'code-quality' | 'security' | 'performance' | 'maintainability';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  estimatedEffort: number;
  impact: string;
  recommendations: string[];
}

interface TechnicalRisk {
  id: string;
  risk: string;
  category: 'security' | 'performance' | 'scalability' | 'reliability';
  probability: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  mitigation: string[];
  owner: string;
  dueDate: string;
}

interface SystemIntegration {
  id: string;
  fromSystem: string;
  toSystem: string;
  type: 'api' | 'database' | 'message-queue' | 'file-transfer';
  status: 'active' | 'deprecated' | 'planned';
  dataFlow: 'bidirectional' | 'unidirectional';
  dependencies: string[];
}

const SolutionArchitectDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const api = useApi();
  const [metrics, setMetrics] = useState<ArchitectureMetric[]>([]);
  const [systemHealth, setSystemHealth] = useState<SystemHealth[]>([]);
  const [technicalDebt, setTechnicalDebt] = useState<TechnicalDebt[]>([]);
  const [technicalRisks, setTechnicalRisks] = useState<TechnicalRisk[]>([]);
  const [systemIntegrations, setSystemIntegrations] = useState<SystemIntegration[]>([]);
  const [showTechSpecModal, setShowTechSpecModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [metricsRes, healthRes, debtRes, risksRes, integrationsRes] = await Promise.all([
        api.get('/solution-architect/metrics'),
        api.get('/solution-architect/system-health'),
        api.get('/solution-architect/technical-debt'),
        api.get('/solution-architect/technical-risks'),
        api.get('/solution-architect/system-integrations')
      ]);
      
      setMetrics(metricsRes.data);
      setSystemHealth(healthRes.data);
      setTechnicalDebt(debtRes.data);
      setTechnicalRisks(risksRes.data);
      setSystemIntegrations(integrationsRes.data);
    } catch (error) {
      console.error('Failed to load Solution Architect dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateTechSpec = async (systemId: string) => {
    try {
      const response = await api.post('/documents/generate', {
        type: 'TRD',
        sourceType: 'system',
        sourceId: systemId,
        template: 'sa-tech-spec-template'
      });
      
      window.location.href = `/documents/${response.data.id}/edit`;
    } catch (error) {
      console.error('Failed to generate technical specification:', error);
    }
  };

  const mitigateRisk = async (riskId: string) => {
    try {
      await api.post(`/solution-architect/technical-risks/${riskId}/mitigate`);
      loadDashboardData();
    } catch (error) {
      console.error('Failed to mitigate risk:', error);
    }
  };

  const addressTechnicalDebt = async (debtId: string) => {
    try {
      await api.post(`/solution-architect/technical-debt/${debtId}/address`);
      loadDashboardData();
    } catch (error) {
      console.error('Failed to address technical debt:', error);
    }
  };

  const MetricCard: React.FC<{ metric: ArchitectureMetric }> = ({ metric }) => (
    <div className={`bg-white rounded-lg shadow-md p-6 border-l-4 ${
      metric.status === 'healthy' ? 'border-green-500' :
      metric.status === 'warning' ? 'border-yellow-500' : 'border-red-500'
    }`}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{metric.name}</h3>
          <p className={`text-3xl font-bold ${
            metric.status === 'healthy' ? 'text-green-600' :
            metric.status === 'warning' ? 'text-yellow-600' : 'text-red-600'
          }`}>
            {metric.value}
          </p>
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'degraded':
      case 'warning':
      case 'deprecated':
        return 'bg-yellow-100 text-yellow-800';
      case 'down':
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'planned':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getRiskScore = (probability: string, impact: string) => {
    const probScore = { low: 1, medium: 2, high: 3 }[probability] || 1;
    const impactScore = { low: 1, medium: 2, high: 3 }[impact] || 1;
    return probScore * impactScore;
  };

  const systemHealthColumns = [
    {
      key: 'system',
      header: 'System',
      render: (item: SystemHealth) => (
        <div>
          <p className="font-medium text-gray-900">{item.system}</p>
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
            {item.status}
          </span>
        </div>
      )
    },
    {
      key: 'uptime',
      header: 'Uptime',
      render: (item: SystemHealth) => `${item.uptime}%`
    },
    {
      key: 'responseTime',
      header: 'Response Time',
      render: (item: SystemHealth) => `${item.responseTime}ms`
    },
    {
      key: 'errorRate',
      header: 'Error Rate',
      render: (item: SystemHealth) => (
        <span className={item.errorRate > 5 ? 'text-red-600 font-semibold' : 'text-gray-600'}>
          {item.errorRate}%
        </span>
      )
    },
    {
      key: 'dependencies',
      header: 'Dependencies',
      render: (item: SystemHealth) => (
        <span className="text-sm text-gray-600">{item.dependencies.length} systems</span>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: SystemHealth) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => generateTechSpec(item.id)}
        >
          Generate Spec
        </Button>
      )
    }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Solution Architect Dashboard"
        subtitle={`${user?.name}, monitor system health and manage technical architecture.`}
        className="bg-gradient-to-r from-purple-600 to-purple-800 text-white rounded-lg"
      />

      {/* Architecture Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* System Health */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                <ServerIcon className="h-6 w-6 mr-2 text-purple-600" />
                System Health & Monitoring
              </h2>
              <Button
                variant="primary"
                onClick={() => setShowTechSpecModal(true)}
              >
                Create Architecture Doc
              </Button>
            </div>
            
            <DataTable
              data={systemHealth}
              columns={systemHealthColumns}
              searchable
              sortable
            />
          </div>
        </div>

        {/* Technical Debt & Risks */}
        <div className="space-y-6">
          {/* Technical Debt */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
              <BugAntIcon className="h-6 w-6 mr-2 text-orange-600" />
              Technical Debt
            </h2>
            
            <div className="space-y-3">
              {technicalDebt.slice(0, 5).map((debt) => (
                <div key={debt.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-gray-900">{debt.component}</h3>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSeverityColor(debt.severity)}`}>
                      {debt.severity}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{debt.description}</p>
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-gray-500">
                      <span className="flex items-center">
                        <ArrowPathIcon className="h-4 w-4 mr-1" />
                        {debt.estimatedEffort}h effort
                      </span>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => addressTechnicalDebt(debt.id)}
                    >
                      Address
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Technical Risks */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
              <ExclamationTriangleIcon className="h-6 w-6 mr-2 text-red-600" />
              Technical Risks
            </h2>
            
            <div className="space-y-3">
              {technicalRisks.slice(0, 3).map((risk) => (
                <div key={risk.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-gray-900">{risk.risk}</h3>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        getRiskScore(risk.probability, risk.impact) >= 6 ? 'bg-red-100 text-red-800' :
                        getRiskScore(risk.probability, risk.impact) >= 4 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        Risk: {getRiskScore(risk.probability, risk.impact)}
                      </span>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div>
                      <p className="text-xs text-gray-500">Probability</p>
                      <p className="font-medium">{risk.probability}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Impact</p>
                      <p className="font-medium">{risk.impact}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="text-xs text-gray-500">
                      <p>Owner: {risk.owner}</p>
                      <p>Due: {risk.dueDate}</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => mitigateRisk(risk.id)}
                    >
                      Mitigate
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
                onClick={() => window.location.href = '/documents/templates?type=TRD'}
              >
                <DocumentTextIcon className="h-5 w-5 mr-2" />
                Manage Tech Specs
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/analytics?view=architecture'}
              >
                <ChartBarIcon className="h-5 w-5 mr-2" />
                Architecture Analytics
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => window.location.href = '/reports?type=system-health'}
              >
                <ShieldCheckIcon className="h-5 w-5 mr-2" />
                System Health Report
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* System Integration Map */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
          <CloudIcon className="h-6 w-6 mr-2 text-blue-600" />
          System Integration Map
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {systemIntegrations.map((integration) => (
            <div key={integration.id} className="border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium text-gray-900">
                  {integration.fromSystem} → {integration.toSystem}
                </h3>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(integration.status)}`}>
                  {integration.status}
                </span>
              </div>
              <div className="text-sm text-gray-600">
                <p><strong>Type:</strong> {integration.type}</p>
                <p><strong>Data Flow:</strong> {integration.dataFlow}</p>
                <p><strong>Dependencies:</strong> {integration.dependencies.length}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Technical Specification Modal */}
      <Modal
        isOpen={showTechSpecModal}
        onClose={() => setShowTechSpecModal(false)}
        title="Generate Technical Specification"
      >
        <div className="space-y-4">
          <p className="text-gray-600">
            Create a new technical specification document from system analysis or start from scratch.
          </p>
          <div className="flex space-x-3">
            <Button
              variant="primary"
              onClick={() => {
                setShowTechSpecModal(false);
                const criticalSystems = systemHealth
                  .filter(sys => sys.status === 'down' || sys.errorRate > 5)
                  .map(sys => sys.id);
                if (criticalSystems.length > 0) {
                  generateTechSpec(criticalSystems[0]);
                } else {
                  window.location.href = '/documents/create?type=TRD&template=sa-tech-spec-template';
                }
              }}
            >
              From System Analysis
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowTechSpecModal(false);
                window.location.href = '/documents/create?type=TRD&template=sa-tech-spec-template';
              }}
            >
              Start from Template
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowTechSpecModal(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SolutionArchitectDashboardPage;