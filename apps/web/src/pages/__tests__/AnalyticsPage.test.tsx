/**
 * AnalyticsPage Component Tests
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import AnalyticsPage from '../AnalyticsPage';

// Mock the useApi hook
const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('../../hooks/useApi', () => ({
  useApi: () => ({
    get: mockGet,
    post: mockPost,
  }),
}));

// Mock react-router-dom hooks
const mockUseParams = vi.fn();
const mockUseSearchParams = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => mockUseParams(),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
  };
});

// Mock recharts components
vi.mock('recharts', () => ({
  LineChart: ({ children }: any) => <div data-testid="line-chart">{children}</div>,
  Line: () => <div data-testid="line" />,
  AreaChart: ({ children }: any) => <div data-testid="area-chart">{children}</div>,
  Area: () => <div data-testid="area" />,
  BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
  Bar: () => <div data-testid="bar" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  Legend: () => <div data-testid="legend" />,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
  PieChart: ({ children }: any) => <div data-testid="pie-chart">{children}</div>,
  Pie: () => <div data-testid="pie" />,
  Cell: () => <div data-testid="cell" />,
  ScatterChart: ({ children }: any) => <div data-testid="scatter-chart">{children}</div>,
  Scatter: () => <div data-testid="scatter" />,
}));

// Mock UI components
vi.mock('@autobotz-pm/ui', () => ({
  AIInsightPanel: ({ insights, onRefreshInsights }: any) => (
    <div data-testid="ai-insight-panel">
      <div>Insights: {insights.length}</div>
      <button onClick={onRefreshInsights} data-testid="refresh-insights">
        Refresh Insights
      </button>
    </div>
  ),
}));

// Test wrapper component
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>{children}</BrowserRouter>
);

describe('AnalyticsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseParams.mockReturnValue({ projectId: 'project-1', boardId: 'board-1' });
  });

  it('renders loading state initially', () => {
    mockGet.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    expect(screen.getByText('Loading analytics...')).toBeInTheDocument();
  });

  it('renders error state when API calls fail', async () => {
    mockGet.mockRejectedValue(new Error('API Error'));

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Error loading analytics')).toBeInTheDocument();
      expect(screen.getByText('API Error')).toBeInTheDocument();
    });
  });

  it('renders overview tab with project insights', async () => {
    const mockProjectInsights = {
      projectId: 'project-1',
      orgId: 'org-1',
      generatedAt: new Date().toISOString(),
      timeline: {
        estimatedCompletion: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        confidence: 0.85,
        milestones: [
          {
            name: 'Phase 1 Complete',
            date: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
            confidence: 0.9,
          },
        ],
        risks: [
          {
            factor: 'Resource availability',
            impact: 'medium',
            probability: 0.3,
          },
        ],
      },
      performance: {
        completionRate: 0.75,
        velocity: 12,
        cycleTime: 5.2,
        throughput: 8,
        blockedTasksRatio: 0.1,
        overdueTasksRatio: 0.05,
        workInProgressRatio: 0.3,
        qualityScore: 4.2,
        teamUtilization: 0.85,
        trendAnalysis: {
          velocityTrend: [8, 10, 12, 11, 12],
          qualityTrend: [4.0, 4.1, 4.2, 4.1, 4.2],
          satisfactionTrend: [4.0, 4.2, 4.1, 4.3, 4.2],
        },
      },
      recommendations: [
        {
          id: 'rec-1',
          title: 'Optimize team capacity',
          description: 'Team utilization is high',
          priority: 'HIGH',
          category: 'resource-management',
          impact: 'Prevent burnout',
          effort: 'MEDIUM',
          actions: ['Review workloads', 'Redistribute tasks'],
          timeline: '2 weeks',
          successMetrics: ['Utilization < 85%'],
        },
      ],
      confidence: 0.85,
    };

    const mockProcessMetrics = {
      cycleTime: {
        average: 5.2,
        median: 4.8,
        trend: 'stable' as const,
        data: [
          { date: '2024-01-01', value: 5.0 },
          { date: '2024-01-02', value: 5.4 },
        ],
      },
      leadTime: {
        average: 8.1,
        median: 7.5,
        trend: 'down' as const,
        data: [
          { date: '2024-01-01', value: 8.5 },
          { date: '2024-01-02', value: 7.7 },
        ],
      },
      throughput: {
        daily: 2,
        weekly: 12,
        monthly: 48,
        trend: 'up' as const,
        data: [
          { date: '2024-01-01', value: 10 },
          { date: '2024-01-02', value: 14 },
        ],
      },
      bottlenecks: [
        {
          listId: 'list-1',
          listName: 'In Review',
          score: 2.5,
          reason: 'High task accumulation',
        },
      ],
      efficiency: {
        score: 78,
        suggestions: [
          'Reduce cycle time by breaking down large tasks',
          'Address bottleneck in review process',
        ],
      },
    };

    mockGet
      .mockResolvedValueOnce({ data: mockProcessMetrics })
      .mockResolvedValueOnce({ data: mockProjectInsights });

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
    });

    // Check key metrics cards
    expect(screen.getByText('75%')).toBeInTheDocument(); // Completion rate
    expect(screen.getByText('12')).toBeInTheDocument(); // Velocity
    expect(screen.getByText('5.2')).toBeInTheDocument(); // Cycle time
    expect(screen.getByText('4.2')).toBeInTheDocument(); // Quality score

    // Check bottlenecks section
    expect(screen.getByText('Process Bottlenecks')).toBeInTheDocument();
    expect(screen.getByText('In Review')).toBeInTheDocument();
    expect(screen.getByText('High task accumulation')).toBeInTheDocument();

    // Check recommendations section
    expect(screen.getByText('Top Recommendations')).toBeInTheDocument();
    expect(screen.getByText('Optimize team capacity')).toBeInTheDocument();
  });

  it('renders process analytics tab', async () => {
    const mockProcessMetrics = {
      cycleTime: {
        average: 5.2,
        median: 4.8,
        trend: 'stable' as const,
        data: [
          { date: '2024-01-01', value: 5.0 },
          { date: '2024-01-02', value: 5.4 },
        ],
      },
      leadTime: {
        average: 8.1,
        median: 7.5,
        trend: 'down' as const,
        data: [
          { date: '2024-01-01', value: 8.5 },
          { date: '2024-01-02', value: 7.7 },
        ],
      },
      throughput: {
        daily: 2,
        weekly: 12,
        monthly: 48,
        trend: 'up' as const,
        data: [
          { date: '2024-01-01', value: 10 },
          { date: '2024-01-02', value: 14 },
        ],
      },
      bottlenecks: [],
      efficiency: {
        score: 78,
        suggestions: [
          'Reduce cycle time by breaking down large tasks',
          'Implement WIP limits',
        ],
      },
    };

    mockGet.mockResolvedValueOnce({ data: mockProcessMetrics });

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
    });

    // Switch to process tab
    fireEvent.click(screen.getByText('Process Analytics'));

    await waitFor(() => {
      expect(screen.getByText('Cycle Time')).toBeInTheDocument();
      expect(screen.getByText('5.2 days')).toBeInTheDocument();
      expect(screen.getByText('Lead Time')).toBeInTheDocument();
      expect(screen.getByText('8.1 days')).toBeInTheDocument();
      expect(screen.getByText('Throughput')).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
    });

    // Check efficiency section
    expect(screen.getByText('Process Efficiency')).toBeInTheDocument();
    expect(screen.getByText('78')).toBeInTheDocument();
    expect(screen.getByText('Optimization Suggestions')).toBeInTheDocument();
    expect(screen.getByText('Reduce cycle time by breaking down large tasks')).toBeInTheDocument();
  });

  it('renders predictions tab with timeline data', async () => {
    const mockProjectInsights = {
      projectId: 'project-1',
      orgId: 'org-1',
      generatedAt: new Date().toISOString(),
      timeline: {
        estimatedCompletion: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        confidence: 0.85,
        milestones: [
          {
            name: 'Phase 1 Complete',
            date: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
            confidence: 0.9,
          },
        ],
        risks: [
          {
            factor: 'Resource availability',
            impact: 'high',
            probability: 0.7,
          },
        ],
      },
      performance: {
        completionRate: 0.75,
        velocity: 12,
        cycleTime: 5.2,
        throughput: 8,
        blockedTasksRatio: 0.1,
        overdueTasksRatio: 0.05,
        workInProgressRatio: 0.3,
        qualityScore: 4.2,
        teamUtilization: 0.85,
        trendAnalysis: {
          velocityTrend: [8, 10, 12, 11, 12],
          qualityTrend: [4.0, 4.1, 4.2, 4.1, 4.2],
          satisfactionTrend: [4.0, 4.2, 4.1, 4.3, 4.2],
        },
      },
      recommendations: [],
      confidence: 0.85,
    };

    mockGet.mockResolvedValueOnce({ data: mockProjectInsights });

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
    });

    // Switch to predictions tab
    fireEvent.click(screen.getByText('Predictions'));

    await waitFor(() => {
      expect(screen.getByText('Project Timeline Prediction')).toBeInTheDocument();
      expect(screen.getByText('Estimated Completion')).toBeInTheDocument();
      expect(screen.getByText('85% confidence')).toBeInTheDocument();
    });

    // Check milestones
    expect(screen.getByText('Key Milestones')).toBeInTheDocument();
    expect(screen.getByText('Phase 1 Complete')).toBeInTheDocument();

    // Check risk factors
    expect(screen.getByText('Risk Factors')).toBeInTheDocument();
    expect(screen.getByText('Resource availability')).toBeInTheDocument();
    expect(screen.getByText('70% probability')).toBeInTheDocument();
  });

  it('renders AI insights tab', async () => {
    const mockProjectInsights = {
      projectId: 'project-1',
      orgId: 'org-1',
      generatedAt: new Date().toISOString(),
      timeline: {
        estimatedCompletion: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        confidence: 0.85,
        milestones: [],
        risks: [],
      },
      performance: {
        completionRate: 0.75,
        velocity: 12,
        cycleTime: 5.2,
        throughput: 8,
        blockedTasksRatio: 0.1,
        overdueTasksRatio: 0.05,
        workInProgressRatio: 0.3,
        qualityScore: 4.2,
        teamUtilization: 0.85,
        trendAnalysis: {
          velocityTrend: [8, 10, 12, 11, 12],
          qualityTrend: [4.0, 4.1, 4.2, 4.1, 4.2],
          satisfactionTrend: [4.0, 4.2, 4.1, 4.3, 4.2],
        },
      },
      recommendations: [
        {
          id: 'rec-1',
          title: 'Optimize workflow',
          description: 'Improve process efficiency',
          priority: 'HIGH',
          category: 'process-improvement',
          impact: 'High impact',
          effort: 'MEDIUM',
          actions: ['Action 1', 'Action 2'],
          timeline: '2 weeks',
          successMetrics: ['Metric 1'],
        },
      ],
      confidence: 0.85,
    };

    mockGet.mockResolvedValueOnce({ data: mockProjectInsights });

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
    });

    // Switch to insights tab
    fireEvent.click(screen.getByText('AI Insights'));

    await waitFor(() => {
      expect(screen.getByTestId('ai-insight-panel')).toBeInTheDocument();
      expect(screen.getByText('Insights: 1')).toBeInTheDocument();
    });

    // Test refresh functionality
    const refreshButton = screen.getByTestId('refresh-insights');
    fireEvent.click(refreshButton);

    // Should trigger another API call
    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledTimes(2);
    });
  });

  it('handles tab switching correctly', async () => {
    mockGet.mockResolvedValue({ data: {} });

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
    });

    // Test all tab switches
    const tabs = ['Process Analytics', 'Predictions', 'AI Insights', 'Overview'];
    
    for (const tabName of tabs) {
      fireEvent.click(screen.getByText(tabName));
      
      // Verify tab is active (has blue color class)
      const tabButton = screen.getByText(tabName).closest('button');
      expect(tabButton).toHaveClass('text-blue-600');
    }
  });

  it('handles time range changes', async () => {
    mockGet.mockResolvedValue({ data: {} });

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
    });

    // Find and change time range selector
    const timeRangeSelect = screen.getByDisplayValue('Last Month');
    fireEvent.change(timeRangeSelect, { target: { value: 'week' } });

    expect(timeRangeSelect).toHaveValue('week');
  });

  it('handles refresh data button', async () => {
    mockGet.mockResolvedValue({ data: {} });

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
    });

    // Click refresh button
    const refreshButton = screen.getByText('Refresh Data');
    fireEvent.click(refreshButton);

    // Should show loading state
    expect(screen.getByText('Refreshing...')).toBeInTheDocument();
  });

  it('renders empty state when no data is available', async () => {
    mockUseParams.mockReturnValue({}); // No projectId or boardId
    mockGet.mockResolvedValue({ data: {} });

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('No analytics data available')).toBeInTheDocument();
      expect(screen.getByText('Select a project or board to view comprehensive analytics.')).toBeInTheDocument();
    });
  });

  it('handles API errors gracefully', async () => {
    mockGet.mockRejectedValue(new Error('Network error'));

    render(
      <TestWrapper>
        <AnalyticsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Error loading analytics')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });

    // Test retry functionality
    const retryButton = screen.getByText('Try again');
    fireEvent.click(retryButton);

    // Should attempt to reload data
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});