import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MonitoringPage from '../MonitoringPage';
import { useApi } from '../../hooks/useApi';

// Mock the useApi hook
vi.mock('../../hooks/useApi');
const mockUseApi = useApi as any;

// Mock Heroicons
vi.mock('@heroicons/react/24/outline', () => ({
  ChartBarIcon: () => <div data-testid="chart-bar-icon" />,
  ServerIcon: () => <div data-testid="server-icon" />,
  ExclamationTriangleIcon: () => <div data-testid="exclamation-triangle-icon" />,
  CheckCircleIcon: () => <div data-testid="check-circle-icon" />,
  XCircleIcon: () => <div data-testid="x-circle-icon" />,
  ClockIcon: () => <div data-testid="clock-icon" />,
  DocumentArrowDownIcon: () => <div data-testid="document-arrow-down-icon" />,
  TrashIcon: () => <div data-testid="trash-icon" />
}));

const mockDashboardData = {
  overview: {
    status: 'healthy' as const,
    uptime: 3600,
    alerts: 1,
    criticalAlerts: 0
  },
  metrics: {
    timestamp: '2024-01-01T00:00:00.000Z',
    cpu: {
      usage: 45.5,
      loadAverage: [0.5, 0.7, 0.9]
    },
    memory: {
      total: 8589934592,
      used: 4294967296,
      free: 4294967296,
      percentage: 50.0,
      heap: {
        total: 52428800,
        used: 31457280,
        percentage: 60.0
      }
    },
    disk: {
      total: 1000000000,
      used: 500000000,
      free: 500000000,
      percentage: 50.0
    },
    database: {
      connections: 5,
      responseTime: 150,
      status: 'healthy' as const
    },
    storage: {
      status: 'healthy' as const,
      filesCount: 100,
      totalSize: 1024000
    },
    uptime: 3600
  },
  trends: {
    memory: 2.5,
    cpu: -1.2,
    disk: 0.1
  },
  alerts: [
    { level: 'warning' as const, message: 'Memory usage increasing' }
  ],
  backup: {
    last: {
      id: 'backup_123',
      type: 'sqlite' as const,
      status: 'completed' as const,
      startTime: '2024-01-01T00:00:00.000Z',
      location: './data/backups'
    },
    total: 10,
    successful: 9
  },
  charts: {
    memory: [
      { timestamp: '2024-01-01T00:00:00.000Z', value: 50 },
      { timestamp: '2024-01-01T00:01:00.000Z', value: 52 }
    ],
    cpu: [
      { timestamp: '2024-01-01T00:00:00.000Z', value: 45 },
      { timestamp: '2024-01-01T00:01:00.000Z', value: 48 }
    ],
    disk: [
      { timestamp: '2024-01-01T00:00:00.000Z', value: 60 },
      { timestamp: '2024-01-01T00:01:00.000Z', value: 61 }
    ],
    database: [
      { timestamp: '2024-01-01T00:00:00.000Z', value: 100 },
      { timestamp: '2024-01-01T00:01:00.000Z', value: 120 }
    ]
  }
};

const mockBackupsData = {
  backups: [
    {
      id: 'backup_123',
      type: 'sqlite' as const,
      status: 'completed' as const,
      startTime: '2024-01-01T00:00:00.000Z',
      endTime: '2024-01-01T00:01:00.000Z',
      size: 1024000,
      location: './data/backups/backup_123.db'
    },
    {
      id: 'backup_456',
      type: 'postgresql' as const,
      status: 'failed' as const,
      startTime: '2024-01-01T01:00:00.000Z',
      endTime: '2024-01-01T01:00:30.000Z',
      error: 'Backup failed',
      location: './data/backups'
    }
  ]
};

describe('MonitoringPage', () => {
  let mockRequest: any;

  beforeEach(() => {
    mockRequest = vi.fn();
    mockUseApi.mockReturnValue({
      request: mockRequest
    });

    // Default successful responses
    mockRequest
      .mockResolvedValueOnce(mockDashboardData) // dashboard
      .mockResolvedValueOnce(mockBackupsData); // backups
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should render monitoring dashboard', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('System Monitoring')).toBeInTheDocument();
    });

    // Check overview cards
    expect(screen.getByText('System Status')).toBeInTheDocument();
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(screen.getByText('Uptime')).toBeInTheDocument();
    expect(screen.getByText('1h 0m')).toBeInTheDocument();
    expect(screen.getByText('Active Alerts')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('should display system metrics', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('CPU & Memory')).toBeInTheDocument();
    });

    expect(screen.getByText('CPU Usage')).toBeInTheDocument();
    expect(screen.getByText('45.5%')).toBeInTheDocument();
    expect(screen.getByText('Memory Usage')).toBeInTheDocument();
    expect(screen.getByText('50.0%')).toBeInTheDocument();
    expect(screen.getByText('Heap Usage')).toBeInTheDocument();
    expect(screen.getByText('60.0%')).toBeInTheDocument();
  });

  it('should display storage and database metrics', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Storage & Database')).toBeInTheDocument();
    });

    expect(screen.getByText('Disk Usage')).toBeInTheDocument();
    expect(screen.getByText('Database Status')).toBeInTheDocument();
    expect(screen.getByText('healthy')).toBeInTheDocument();
    expect(screen.getByText('Response time: 150ms')).toBeInTheDocument();
    expect(screen.getByText('File Storage')).toBeInTheDocument();
    expect(screen.getByText('100 files, 1000.00 KB')).toBeInTheDocument();
  });

  it('should display alerts', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('System Alerts')).toBeInTheDocument();
    });

    expect(screen.getByText('Memory usage increasing')).toBeInTheDocument();
  });

  it('should display backup history', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Recent Backups')).toBeInTheDocument();
    });

    expect(screen.getByText('backup_123...')).toBeInTheDocument();
    expect(screen.getByText('sqlite')).toBeInTheDocument();
    expect(screen.getByText('completed')).toBeInTheDocument();
    expect(screen.getByText('1000.00 KB')).toBeInTheDocument();

    expect(screen.getByText('backup_456...')).toBeInTheDocument();
    expect(screen.getByText('postgresql')).toBeInTheDocument();
    expect(screen.getByText('failed')).toBeInTheDocument();
  });

  it('should trigger backup when button is clicked', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Create Backup')).toBeInTheDocument();
    });

    const backupButton = screen.getByText('Create Backup');
    fireEvent.click(backupButton);

    await waitFor(() => {
      expect(mockRequest).toHaveBeenCalledWith('/monitoring/backup', {
        method: 'POST',
        body: JSON.stringify({ type: 'manual' })
      });
    });
  });

  it('should cleanup backups when button is clicked', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Cleanup Old Backups')).toBeInTheDocument();
    });

    const cleanupButton = screen.getByText('Cleanup Old Backups');
    fireEvent.click(cleanupButton);

    await waitFor(() => {
      expect(mockRequest).toHaveBeenCalledWith('/monitoring/backups/cleanup', {
        method: 'DELETE'
      });
    });
  });

  it('should handle loading state', () => {
    mockRequest.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<MonitoringPage />);

    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('should handle error state', async () => {
    mockRequest.mockRejectedValueOnce(new Error('Failed to load data'));

    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Error')).toBeInTheDocument();
      expect(screen.getByText('Failed to load data')).toBeInTheDocument();
    });
  });

  it('should display unhealthy status correctly', async () => {
    const unhealthyData = {
      ...mockDashboardData,
      overview: {
        ...mockDashboardData.overview,
        status: 'unhealthy' as const,
        criticalAlerts: 2
      },
      alerts: [
        { level: 'critical' as const, message: 'Database connection failed' },
        { level: 'critical' as const, message: 'High memory usage' }
      ]
    };

    mockRequest
      .mockResolvedValueOnce(unhealthyData)
      .mockResolvedValueOnce(mockBackupsData);

    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Unhealthy')).toBeInTheDocument();
      expect(screen.getByText('2 (2 critical)')).toBeInTheDocument();
    });

    expect(screen.getByText('Database connection failed')).toBeInTheDocument();
    expect(screen.getByText('High memory usage')).toBeInTheDocument();
  });

  it('should format bytes correctly', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('4.00 GB / 8.00 GB')).toBeInTheDocument(); // Memory
      expect(screen.getByText('476.84 MB / 953.67 MB')).toBeInTheDocument(); // Disk
      expect(screen.getByText('30.00 MB / 50.00 MB')).toBeInTheDocument(); // Heap
    });
  });

  it('should format uptime correctly', async () => {
    const longUptimeData = {
      ...mockDashboardData,
      overview: {
        ...mockDashboardData.overview,
        uptime: 90061 // 1 day, 1 hour, 1 minute, 1 second
      },
      metrics: {
        ...mockDashboardData.metrics,
        uptime: 90061
      }
    };

    mockRequest
      .mockResolvedValueOnce(longUptimeData)
      .mockResolvedValueOnce(mockBackupsData);

    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('1d 1h 1m')).toBeInTheDocument();
    });
  });

  it('should show backup loading state', async () => {
    render(<MonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Create Backup')).toBeInTheDocument();
    });

    // Mock backup request to be pending
    mockRequest.mockImplementation(() => new Promise(() => {}));

    const backupButton = screen.getByText('Create Backup');
    fireEvent.click(backupButton);

    await waitFor(() => {
      expect(screen.getByText('Creating Backup...')).toBeInTheDocument();
    });
  });

  it('should refresh data periodically', async () => {
    vi.useFakeTimers();

    render(<MonitoringPage />);

    await waitFor(() => {
      expect(mockRequest).toHaveBeenCalledTimes(2); // Initial load
    });

    // Fast forward 30 seconds
    vi.advanceTimersByTime(30000);

    await waitFor(() => {
      expect(mockRequest).toHaveBeenCalledTimes(4); // Refresh calls
    });

    vi.useRealTimers();
  });
});