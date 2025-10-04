import React, { useState, useEffect } from 'react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Checkbox } from '../components/ui/Checkbox';
import { 
  BarChart3, 
  Download, 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  Settings,
  DollarSign,
  Users,
  FolderOpen,
  Zap,
  HardDrive,
  FileText,
  Upload,
  Download as DownloadIcon
} from 'lucide-react';

interface UsageData {
  organizationId: string;
  currentPlan: 'starter' | 'pro' | 'enterprise';
  billingPeriod: {
    start: Date;
    end: Date;
  };
  usage: {
    [key: string]: {
      current: number;
      limit: number;
      percentage: number;
      trend: 'up' | 'down' | 'stable';
    };
  };
  alerts: Array<{
    id: string;
    metric: string;
    threshold: number;
    currentValue: number;
    severity: 'warning' | 'critical';
    message: string;
    createdAt: string;
    acknowledged: boolean;
  }>;
  costs: {
    current: number;
    projected: number;
    currency: string;
  };
}

interface ThresholdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => void;
  metric?: string;
}

const METRIC_ICONS = {
  seats: Users,
  projects: FolderOpen,
  ai_tokens: Zap,
  storage_mb: HardDrive,
  documents: FileText,
  api_calls: BarChart3,
  exports: DownloadIcon,
  imports: Upload
};

const METRIC_LABELS = {
  seats: 'Team Members',
  projects: 'Projects',
  ai_tokens: 'AI Tokens',
  storage_mb: 'Storage (MB)',
  documents: 'Documents',
  api_calls: 'API Calls',
  exports: 'Exports',
  imports: 'Imports'
};

const PLAN_COLORS = {
  starter: 'bg-blue-100 text-blue-800',
  pro: 'bg-purple-100 text-purple-800',
  enterprise: 'bg-gold-100 text-gold-800'
};

const ThresholdModal: React.FC<ThresholdModalProps> = ({ isOpen, onClose, onSave, metric }) => {
  const [threshold, setThreshold] = useState('');
  const [alertPercentage, setAlertPercentage] = useState('80');
  const [autoThrottle, setAutoThrottle] = useState(false);

  const handleSave = () => {
    onSave({
      metric,
      threshold: parseFloat(threshold),
      alertPercentage: parseFloat(alertPercentage) / 100,
      autoThrottle
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Set Threshold for ${METRIC_LABELS[metric as keyof typeof METRIC_LABELS]}`}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Threshold Value
          </label>
          <Input
            type="number"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            placeholder="Enter threshold value"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Alert Percentage (%)
          </label>
          <Input
            type="number"
            value={alertPercentage}
            onChange={(e) => setAlertPercentage(e.target.value)}
            placeholder="80"
            min="1"
            max="100"
          />
          <p className="text-xs text-gray-500 mt-1">
            Alert when usage reaches this percentage of the threshold
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <Checkbox
            checked={autoThrottle}
            onChange={setAutoThrottle}
          />
          <label className="text-sm text-gray-700">
            Auto-throttle when threshold is exceeded
          </label>
        </div>

        <div className="flex justify-end space-x-2 pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!threshold}>
            Save Threshold
          </Button>
        </div>
      </div>
    </Modal>
  );
};

const UsageDashboardPage: React.FC = () => {
  const [usageData, setUsageData] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [thresholdModal, setThresholdModal] = useState<{ isOpen: boolean; metric?: string }>({
    isOpen: false
  });

  useEffect(() => {
    fetchUsageData();
  }, []);

  const fetchUsageData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/usage/dashboard', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch usage data');
      }

      const data = await response.json();
      setUsageData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = async () => {
    try {
      const response = await fetch('/api/usage/dashboard/csv', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to export CSV');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `usage-dashboard-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to export CSV:', err);
    }
  };

  const acknowledgeAlert = async (alertId: string) => {
    try {
      const response = await fetch(`/api/usage/alerts/${alertId}/acknowledge`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        fetchUsageData(); // Refresh data
      }
    } catch (err) {
      console.error('Failed to acknowledge alert:', err);
    }
  };

  const saveThreshold = async (thresholdData: any) => {
    try {
      const response = await fetch('/api/usage/thresholds', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(thresholdData)
      });

      if (response.ok) {
        fetchUsageData(); // Refresh data
      }
    } catch (err) {
      console.error('Failed to save threshold:', err);
    }
  };

  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="h-4 w-4 text-red-500" />;
      case 'down':
        return <TrendingDown className="h-4 w-4 text-green-500" />;
      default:
        return <Minus className="h-4 w-4 text-gray-500" />;
    }
  };

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return 'bg-red-500';
    if (percentage >= 75) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Usage Data</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Button onClick={fetchUsageData}>Try Again</Button>
        </div>
      </div>
    );
  }

  if (!usageData) {
    return null;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Usage Dashboard</h1>
            <p className="text-gray-600 mt-1">
              Monitor your organization's usage and costs
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Badge className={PLAN_COLORS[usageData.currentPlan]}>
              {usageData.currentPlan.toUpperCase()} PLAN
            </Badge>
            <Button variant="outline" onClick={exportCSV}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {usageData.alerts.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Active Alerts</h2>
          <div className="space-y-3">
            {usageData.alerts.map((alert) => (
              <Card key={alert.id} className={`border-l-4 ${alert.severity === 'critical' ? 'border-l-red-500' : 'border-l-yellow-500'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <AlertTriangle className={`h-5 w-5 ${alert.severity === 'critical' ? 'text-red-500' : 'text-yellow-500'}`} />
                    <div>
                      <p className="font-medium text-gray-900">{alert.message}</p>
                      <p className="text-sm text-gray-600">
                        {METRIC_LABELS[alert.metric as keyof typeof METRIC_LABELS]} • {new Date(alert.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => acknowledgeAlert(alert.id)}
                  >
                    Acknowledge
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Cost Overview */}
      <div className="mb-8">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Cost Overview</h2>
            <DollarSign className="h-5 w-5 text-green-500" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-gray-600">Current Month</p>
              <p className="text-2xl font-bold text-gray-900">
                ${usageData.costs.current.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Projected</p>
              <p className="text-2xl font-bold text-gray-900">
                ${usageData.costs.projected.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Billing Period</p>
              <p className="text-sm text-gray-900">
                {new Date(usageData.billingPeriod.start).toLocaleDateString()} - {new Date(usageData.billingPeriod.end).toLocaleDateString()}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Usage Metrics */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Usage Metrics</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {Object.entries(usageData.usage).map(([metric, data]) => {
            const Icon = METRIC_ICONS[metric as keyof typeof METRIC_ICONS];
            const label = METRIC_LABELS[metric as keyof typeof METRIC_LABELS];
            
            return (
              <Card key={metric}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <Icon className="h-5 w-5 text-gray-600" />
                    <h3 className="font-medium text-gray-900">{label}</h3>
                  </div>
                  <div className="flex items-center space-x-1">
                    {getTrendIcon(data.trend)}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setThresholdModal({ isOpen: true, metric })}
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">
                      {data.current.toLocaleString()} / {data.limit === Infinity ? '∞' : data.limit.toLocaleString()}
                    </span>
                    <span className="font-medium">
                      {data.percentage.toFixed(1)}%
                    </span>
                  </div>
                  
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${getUsageColor(data.percentage)}`}
                      style={{ width: `${Math.min(data.percentage, 100)}%` }}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Threshold Modal */}
      <ThresholdModal
        isOpen={thresholdModal.isOpen}
        onClose={() => setThresholdModal({ isOpen: false })}
        onSave={saveThreshold}
        metric={thresholdModal.metric}
      />
    </div>
  );
};

export default UsageDashboardPage;