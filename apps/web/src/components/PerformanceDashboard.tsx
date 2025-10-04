/**
 * Performance Dashboard Component
 * Displays performance metrics, budget status, and alerts
 */

import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, Clock, Zap, TrendingUp, TrendingDown } from 'lucide-react';

interface PerformanceBudget {
  budget: number;
  current: number | null;
  violations: number;
  violationRate: number;
  status: 'passing' | 'failing' | 'no_data';
  samples: number;
}

interface PerformanceAlert {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  metric: string;
  threshold: number;
  actualValue: number;
  route?: string;
  timestamp: number;
  description: string;
}

interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: number;
  route?: string;
}

export function PerformanceDashboard() {
  const [budgetStatus, setBudgetStatus] = useState<Record<string, PerformanceBudget>>({});
  const [alerts, setAlerts] = useState<PerformanceAlert[]>([]);
  const [metrics, setMetrics] = useState<PerformanceMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTimeWindow, setSelectedTimeWindow] = useState('1h');

  useEffect(() => {
    loadPerformanceData();
    const interval = setInterval(loadPerformanceData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, [selectedTimeWindow]);

  const loadPerformanceData = async () => {
    try {
      setLoading(true);
      
      // Load budget status
      const budgetResponse = await fetch('/api/monitoring/budget-status');
      const budgetData = await budgetResponse.json();
      setBudgetStatus(budgetData.budgets);

      // Load recent alerts
      const alertsResponse = await fetch('/api/monitoring/alerts?limit=50');
      const alertsData = await alertsResponse.json();
      setAlerts(alertsData.alerts);

      // Load recent metrics
      const timeWindow = getTimeWindowMs(selectedTimeWindow);
      const since = Date.now() - timeWindow;
      const metricsResponse = await fetch(`/api/monitoring/metrics?since=${since}&limit=1000`);
      const metricsData = await metricsResponse.json();
      setMetrics(metricsData.metrics);
    } catch (error) {
      console.error('Failed to load performance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTimeWindowMs = (window: string): number => {
    switch (window) {
      case '15m': return 15 * 60 * 1000;
      case '1h': return 60 * 60 * 1000;
      case '6h': return 6 * 60 * 60 * 1000;
      case '24h': return 24 * 60 * 60 * 1000;
      default: return 60 * 60 * 1000;
    }
  };

  const getBudgetStatusIcon = (status: string) => {
    switch (status) {
      case 'passing':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'failing':
        return <AlertTriangle className="h-5 w-5 text-red-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-400" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'text-red-600 bg-red-50 border-red-200';
      case 'high': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'low': return 'text-blue-600 bg-blue-50 border-blue-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const formatMetricValue = (metric: string, value: number | null): string => {
    if (value === null) return 'N/A';
    
    switch (metric) {
      case 'lcp':
      case 'tti':
      case 'fcp':
      case 'fid':
        return `${value.toFixed(0)}ms`;
      case 'cls':
        return value.toFixed(3);
      case 'jsSize':
        return `${value.toFixed(1)}MB`;
      default:
        return value.toFixed(2);
    }
  };

  const getMetricTrend = (metric: string): 'up' | 'down' | 'stable' => {
    const recentMetrics = metrics
      .filter(m => m.name === metric)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 10);

    if (recentMetrics.length < 2) return 'stable';

    const recent = recentMetrics.slice(0, 5);
    const older = recentMetrics.slice(5, 10);

    const recentAvg = recent.reduce((sum, m) => sum + m.value, 0) / recent.length;
    const olderAvg = older.reduce((sum, m) => sum + m.value, 0) / older.length;

    const change = ((recentAvg - olderAvg) / olderAvg) * 100;

    if (Math.abs(change) < 5) return 'stable';
    return change > 0 ? 'up' : 'down';
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="bg-gray-200 rounded-lg h-32"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Performance Dashboard</h1>
        <div className="flex items-center space-x-4">
          <select
            value={selectedTimeWindow}
            onChange={(e) => setSelectedTimeWindow(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm"
          >
            <option value="15m">Last 15 minutes</option>
            <option value="1h">Last hour</option>
            <option value="6h">Last 6 hours</option>
            <option value="24h">Last 24 hours</option>
          </select>
          <button
            onClick={loadPerformanceData}
            className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Performance Budget Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Object.entries(budgetStatus).map(([metric, budget]) => {
          const trend = getMetricTrend(metric);
          const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : null;
          
          return (
            <div key={metric} className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">
                  {metric.toUpperCase()}
                </h3>
                <div className="flex items-center space-x-2">
                  {TrendIcon && (
                    <TrendIcon className={`h-4 w-4 ${
                      trend === 'up' ? 'text-red-500' : 'text-green-500'
                    }`} />
                  )}
                  {getBudgetStatusIcon(budget.status)}
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-2xl font-bold text-gray-900">
                    {formatMetricValue(metric, budget.current)}
                  </span>
                  <span className="text-sm text-gray-500">
                    Budget: {formatMetricValue(metric, budget.budget)}
                  </span>
                </div>
                
                {budget.samples > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>{budget.violations} violations</span>
                      <span>{budget.violationRate.toFixed(1)}% rate</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${
                          budget.violationRate > 10 ? 'bg-red-500' :
                          budget.violationRate > 5 ? 'bg-yellow-500' : 'bg-green-500'
                        }`}
                        style={{ width: `${Math.min(budget.violationRate, 100)}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Alerts */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Recent Alerts</h2>
        </div>
        <div className="divide-y divide-gray-200">
          {alerts.length === 0 ? (
            <div className="px-6 py-8 text-center text-gray-500">
              <Zap className="h-8 w-8 mx-auto mb-2 text-gray-400" />
              <p>No recent performance alerts</p>
            </div>
          ) : (
            alerts.slice(0, 10).map((alert) => (
              <div key={alert.id} className="px-6 py-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getSeverityColor(alert.severity)}`}>
                        {alert.severity.toUpperCase()}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {alert.metric}
                      </span>
                      {alert.route && (
                        <span className="text-xs text-gray-500">
                          {alert.route}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mb-2">
                      {alert.description}
                    </p>
                    <div className="flex items-center space-x-4 text-xs text-gray-500">
                      <span>
                        Value: {formatMetricValue(alert.metric, alert.actualValue)}
                      </span>
                      <span>
                        Threshold: {formatMetricValue(alert.metric, alert.threshold)}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 ml-4">
                    {new Date(alert.timestamp).toLocaleString()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Performance Metrics Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Metric Distribution</h3>
          <div className="space-y-4">
            {Object.keys(budgetStatus).map(metric => {
              const metricData = metrics.filter(m => m.name === metric);
              const values = metricData.map(m => m.value);
              
              if (values.length === 0) return null;
              
              const min = Math.min(...values);
              const max = Math.max(...values);
              const avg = values.reduce((sum, val) => sum + val, 0) / values.length;
              
              return (
                <div key={metric} className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-700">
                      {metric.toUpperCase()}
                    </span>
                    <span className="text-xs text-gray-500">
                      {values.length} samples
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Min:</span>
                      <span className="ml-1 font-medium">
                        {formatMetricValue(metric, min)}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">Avg:</span>
                      <span className="ml-1 font-medium">
                        {formatMetricValue(metric, avg)}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">Max:</span>
                      <span className="ml-1 font-medium">
                        {formatMetricValue(metric, max)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Route Performance</h3>
          <div className="space-y-3">
            {(() => {
              const routeMetrics = metrics.reduce((acc, metric) => {
                const route = metric.route || 'Unknown';
                if (!acc[route]) acc[route] = [];
                acc[route].push(metric.value);
                return acc;
              }, {} as Record<string, number[]>);

              return Object.entries(routeMetrics)
                .sort(([,a], [,b]) => b.length - a.length)
                .slice(0, 8)
                .map(([route, values]) => {
                  const avg = values.reduce((sum, val) => sum + val, 0) / values.length;
                  return (
                    <div key={route} className="flex justify-between items-center">
                      <span className="text-sm text-gray-700 truncate flex-1 mr-4">
                        {route}
                      </span>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-gray-500">
                          {values.length} samples
                        </span>
                        <span className="text-sm font-medium">
                          {avg.toFixed(0)}ms avg
                        </span>
                      </div>
                    </div>
                  );
                });
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}