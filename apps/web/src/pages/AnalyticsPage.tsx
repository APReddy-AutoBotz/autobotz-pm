import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { AIInsightPanel } from '@autobotz-pm/ui';
import { useApi } from '../hooks/useApi';

interface ProcessMetrics {
  totalProcesses: number;
  completedProcesses: number;
  averageCompletionTime: number;
  efficiency: number;
}

interface ProjectInsights {
  timeline: {
    estimated: string;
    actual: string;
    variance: number;
  };
  risks: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
  }>;
  recommendations: string[];
}

const AnalyticsPage: React.FC = () => {
  const { projectId, boardId } = useParams();
  const { api } = useApi();
  
  const [activeTab, setActiveTab] = useState('overview');
  const [processMetrics, setProcessMetrics] = useState<ProcessMetrics | null>(null);
  const [projectInsights, setProjectInsights] = useState<ProjectInsights | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        setIsLoading(true);
        const [metricsResponse, insightsResponse] = await Promise.all([
          api.get(`/analytics/process-metrics?projectId=${projectId}&boardId=${boardId}`),
          api.get(`/analytics/project-insights?projectId=${projectId}`)
        ]);
        
        setProcessMetrics(metricsResponse.data);
        setProjectInsights(insightsResponse.data);
      } catch (err) {
        setError('Failed to load analytics data');
        console.error('Analytics error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    if (projectId) {
      loadAnalytics();
    }
  }, [projectId, boardId, api]);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'process', label: 'Process Analytics', icon: '⚙️' },
    { id: 'predictions', label: 'Predictions', icon: '🔮' },
    { id: 'insights', label: 'AI Insights', icon: '🤖' }
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        <span className="ml-2">Loading analytics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex">
          <div className="text-red-600">{error}</div>
        </div>
      </div>
    );
  }

  const renderOverviewTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-2">Total Processes</h3>
          <p className="text-3xl font-bold text-blue-600">{processMetrics?.totalProcesses || 0}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-2">Completed</h3>
          <p className="text-3xl font-bold text-green-600">{processMetrics?.completedProcesses || 0}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-2">Avg. Time</h3>
          <p className="text-3xl font-bold text-orange-600">{processMetrics?.averageCompletionTime || 0}h</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-2">Efficiency</h3>
          <p className="text-3xl font-bold text-purple-600">{processMetrics?.efficiency || 0}%</p>
        </div>
      </div>
    </div>
  );

  const renderProcessTab = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-4">Process Analytics</h3>
        <p className="text-gray-600">Process analytics data will be displayed here.</p>
      </div>
    </div>
  );

  const renderPredictionsTab = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-4">Timeline Predictions</h3>
        {projectInsights?.timeline && (
          <div className="space-y-2">
            <p><strong>Estimated:</strong> {projectInsights.timeline.estimated}</p>
            <p><strong>Actual:</strong> {projectInsights.timeline.actual}</p>
            <p><strong>Variance:</strong> {projectInsights.timeline.variance}%</p>
          </div>
        )}
      </div>
    </div>
  );

  const renderInsightsTab = () => (
    <div className="h-full">
      <AIInsightPanel
        projectId={projectId}
        boardId={boardId}
        context={{
          processMetrics,
          projectInsights,
          currentTab: activeTab
        }}
      />
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="px-6 py-4">
          <h1 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h1>
          <nav className="mt-4 flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'overview' && renderOverviewTab()}
        {activeTab === 'process' && renderProcessTab()}
        {activeTab === 'predictions' && renderPredictionsTab()}
        {activeTab === 'insights' && renderInsightsTab()}
      </div>
    </div>
  );
};

export default AnalyticsPage;
