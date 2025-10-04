import React, { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';

interface Alert {
  level: 'warning' | 'critical';
  message: string;
}

interface BackupStatus {
  id: string;
  type: string;
  status: 'completed' | 'failed' | 'running';
  startTime: string;
  size?: number;
  location: string;
}

interface DashboardData {
  overview: {
    status: 'healthy' | 'warning' | 'critical';
    uptime: number;
    alerts: number;
    criticalAlerts: number;
  };
  metrics: {
    cpu: { usage: number };
    memory: { 
      used: number; 
      total: number; 
      percentage: number;
      heap: { used: number; total: number; percentage: number };
    };
    disk: { used: number; total: number; percentage: number };
    database: { status: string; responseTime: number };
    storage: { status: string; filesCount: number; totalSize: number };
  };
  backup: {
    last?: BackupStatus;
  };
  alerts: Alert[];
}

export default function MonitoringPage() {
  const { api } = useApi();
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    overview: {
      status: 'healthy',
      uptime: 0,
      alerts: 0,
      criticalAlerts: 0
    },
    metrics: {
      cpu: { usage: 0 },
      memory: { used: 0, total: 0, percentage: 0, heap: { used: 0, total: 0, percentage: 0 } },
      disk: { used: 0, total: 0, percentage: 0 },
      database: { status: 'healthy', responseTime: 0 },
      storage: { status: 'healthy', filesCount: 0, totalSize: 0 }
    },
    backup: {},
    alerts: []
  });
  
  const [backups, setBackups] = useState<BackupStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const [dashboardResponse, backupsResponse] = await Promise.all([
          api.get('/monitoring/dashboard'),
          api.get('/monitoring/backups')
        ]);
        
        setDashboardData(dashboardResponse.data);
        setBackups(backupsResponse.data);
      } catch (error) {
        console.error('Failed to load monitoring data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadDashboardData();
    const interval = setInterval(loadDashboardData, 30000); // Refresh every 30 seconds
    
    return () => clearInterval(interval);
  }, [api]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${days}d ${hours}h ${minutes}m`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'text-green-600';
      case 'warning': return 'text-yellow-600';
      case 'critical': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        <span className="ml-2">Loading monitoring data...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">System Monitoring</h1>
        <p className="text-gray-600">Monitor system health, performance, and backups</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-2">System Status</h3>
          <p className={`text-2xl font-bold ${getStatusColor(dashboardData.overview.status)}`}>
            {dashboardData.overview.status.charAt(0).toUpperCase() + dashboardData.overview.status.slice(1)}
          </p>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-2">Uptime</h3>
          <p className="text-2xl font-bold text-blue-600">
            {formatUptime(dashboardData.overview.uptime)}
          </p>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-2">Active Alerts</h3>
          <p className="text-2xl font-bold text-yellow-600">
            {dashboardData.overview.alerts}
          </p>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-2">CPU Usage</h3>
          <p className="text-2xl font-bold text-purple-600">
            {dashboardData.metrics.cpu.usage.toFixed(1)}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Memory Usage</h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Memory</span>
                <span>{dashboardData.metrics.memory.percentage.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{ width: `${Math.min(dashboardData.metrics.memory.percentage, 100)}%` }}
                ></div>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {formatBytes(dashboardData.metrics.memory.used)} / {formatBytes(dashboardData.metrics.memory.total)}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Disk Usage</h3>
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span>Disk Space</span>
              <span>{dashboardData.metrics.disk.percentage.toFixed(1)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full ${
                  dashboardData.metrics.disk.percentage > 90 ? 'bg-red-600' :
                  dashboardData.metrics.disk.percentage > 80 ? 'bg-yellow-600' : 'bg-green-600'
                }`}
                style={{ width: `${Math.min(dashboardData.metrics.disk.percentage, 100)}%` }}
              ></div>
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {formatBytes(dashboardData.metrics.disk.used)} / {formatBytes(dashboardData.metrics.disk.total)}
            </div>
          </div>
        </div>
      </div>

      {dashboardData.alerts.length > 0 && (
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">System Alerts</h2>
          </div>
          <div className="p-6">
            <div className="space-y-3">
              {dashboardData.alerts.map((alert, index) => (
                <div
                  key={`alert-${alert.message?.slice(0, 20) || index}`}
                  className={`flex items-center p-3 rounded-md ${
                    alert.level === 'critical' 
                      ? 'bg-red-50 border border-red-200' 
                      : 'bg-yellow-50 border border-yellow-200'
                  }`}
                >
                  <span className={alert.level === 'critical' ? 'text-red-800' : 'text-yellow-800'}>
                    {alert.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Recent Backups</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Started
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Size
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {backups.slice(0, 10).map((backup) => (
                <tr key={backup.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                    {backup.id.substring(0, 12)}...
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {backup.type}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      backup.status === 'completed' ? 'bg-green-100 text-green-800' :
                      backup.status === 'failed' ? 'bg-red-100 text-red-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {backup.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(backup.startTime).toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {backup.size ? formatBytes(backup.size) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
