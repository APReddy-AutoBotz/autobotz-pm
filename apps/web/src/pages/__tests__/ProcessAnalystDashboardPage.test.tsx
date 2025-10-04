import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import ProcessAnalystDashboardPage from '../ProcessAnalystDashboardPage';
import { useAuth } from '../../contexts/AuthContext';
import { useApi } from '../../hooks/useApi';

// Mock dependencies
vi.mock('../../contexts/AuthContext');
vi.mock('../../hooks/useApi');
vi.mock('@heroicons/react/24/outline', () => ({
  Cog6ToothIcon: () => <div data-testid="cog-6-tooth-icon" />,
  ChartBarIcon: () => <div data-testid="chart-bar-icon" />,
  ExclamationTriangleIcon: () => <div data-testid="exclamation-triangle-icon" />,
  ClockIcon: () => <div data-testid="clock-icon" />,
  ArrowTrendingUpIcon: () => <div data-testid="arrow-trending-up-icon" />,
  ArrowTrendingDownIcon: () => <div data-testid="arrow-trending-down-icon" />,
  DocumentTextIcon: () => <div data-testid="document-text-icon" />,
  CurrencyDollarIcon: () => <div data-testid="currency-dollar-icon" />
}));

const mockUseAuth = useAuth as vi.MockedFunction<typeof useAuth>;
const mockUseApi = useApi as vi.MockedFunction<typeof useApi>;

const mockUser = {
  id: 'user1',
  name: 'Alex Johnson',
  email: 'alex@example.com',
  orgId: 'org1',
  role: 'ADMIN'
};

const mockMetrics = [
  {
    id: 'total-processes',
    name: 'Total Processes',
    value: 12,
    change: 8,
    trend: 'up' as const,
    unit: ''
  },
  {
    id: 'active-processes',
    name: 'Active Processes',
    value: 8,
    change: 0,
    trend: 'stable' as const,
    unit: ''
  },
  {
    id: 'avg-cycle-time',
    name: 'Avg Cycle Time',
    value: 18,
    change: -12,
    trend: 'up' as const,
    unit: 'h'
  },
  {
    id: 'avg-throughput',
    name: 'Avg Throughput',
    value: 24,
    change: 15,
    trend: 'up' as const,
    unit: '/day'
  }
];

const mockWorkflowEfficiency = [
  {
    id: 'workflow1',
    processName: 'User Onboarding Process',
    cycleTime: 16,
    leadTime: 20,
    throughput: 15,
    efficiency: 85,
    bottlenecks: ['Account verification delay', 'Document processing'],
    status: 'optimal' as const
  },
  {
    id: 'workflow2',
    processName: 'Feature Development Process',
    cycleTime: 48,
    leadTime: 60,
    throughput: 8,
    efficiency: 65,
    bottlenecks: ['Code review bottleneck', 'Testing delays', 'Deployment issues'],
    status: 'needs-attention' as const
  },
  {
    id: 'workflow3',
    processName: 'Bug Resolution Process',
    cycleTime: 72,
    leadTime: 90,
    throughput: 5,
    efficiency: 45,
    bottlenecks: ['Reproduction issues', 'Priority conflicts', 'Resource constraints'],
    status: 'critical' as const
  }
];

const mockBottlenecks = [
  {
    id: 'bottleneck1',
    process: 'User Onboarding',
    stage: 'Account Verification',
    impact: 'high' as const,
    waitTime: 24,
    frequency: 15,
    recommendations: ['Implement automated verification', 'Add self-service options']
  },
  {
    id: 'bottleneck2',
    process: 'Feature Development',
    stage: 'Code Review',
    impact: 'medium' as const,
    waitTime: 8,
    frequency: 25,
    recommendations: ['Add more reviewers', 'Implement automated checks']
  }
];

const mockOptimizations = [
  {
    id: 'opt1',
    process: 'User Onboarding',
    currentEfficiency: 65,
    proposedEfficiency: 85,
    estimatedROI: 125000,
    implementationEffort: 'medium' as const,
    priority: 'high' as const,
    recommendations: ['Automate verification', 'Progressive onboarding']
  },
  {
    id: 'opt2',
    process: 'Feature Development',
    currentEfficiency: 72,
    proposedEfficiency: 88,
    estimatedROI: 200000,
    implementationEffort: 'high' as const,
    priority: 'high' as const,
    recommendations: ['CI/CD pipeline', 'Automated testing']
  }
];

const mockApi = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn()
};

describe('ProcessAnalystDashboardPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      user: mockUser,
      login: vi.fn(),
      logout: vi.fn(),
      loading: false
    });

    mockUseApi.mockReturnValue(mockApi);

    // Setup default API responses
    mockApi.get.mockImplementation((url: string) => {
      switch (url) {
        case '/process-analyst/metrics':
          return Promise.resolve({ data: mockMetrics });
        case '/process-analyst/workflow-efficiency':
          return Promise.resolve({ data: mockWorkflowEfficiency });
        case '/process-analyst/bottlenecks':
          return Promise.resolve({ data: mockBottlenecks });
        case '/process-analyst/optimizations':
          return Promise.resolve({ data: mockOptimizations });
        default:
          return Promise.resolve({ data: [] });
      }
    });

    mockApi.post.mockResolvedValue({ data: { success: true } });

    // Mock window.location.href
    Object.defineProperty(window, 'location', {
      value: { href: '' },
      writable: true
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should render Process Analyst dashboard with user greeting', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Process Analyst Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Welcome back, Alex Johnson. Optimize workflows and identify process improvements.')).toBeInTheDocument();
    });
  });

  it('should display process metrics cards', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Total Processes')).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByText('+8%')).toBeInTheDocument();

      expect(screen.getByText('Active Processes')).toBeInTheDocument();
      expect(screen.getByText('8')).toBeInTheDocument();

      expect(screen.getByText('Avg Cycle Time')).toBeInTheDocument();
      expect(screen.getByText('18h')).toBeInTheDocument();
      expect(screen.getByText('-12%')).toBeInTheDocument();

      expect(screen.getByText('Avg Throughput')).toBeInTheDocument();
      expect(screen.getByText('24/day')).toBeInTheDocument();
      expect(screen.getByText('+15%')).toBeInTheDocument();
    });
  });

  it('should display workflow efficiency metrics', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Workflow Efficiency Metrics')).toBeInTheDocument();
      expect(screen.getByText('User Onboarding Process')).toBeInTheDocument();
      expect(screen.getByText('Feature Development Process')).toBeInTheDocument();
      expect(screen.getByText('Bug Resolution Process')).toBeInTheDocument();
      
      expect(screen.getByText('85%')).toBeInTheDocument(); // Efficiency
      expect(screen.getByText('16h')).toBeInTheDocument(); // Cycle time
      expect(screen.getByText('15/day')).toBeInTheDocument(); // Throughput
    });
  });

  it('should show correct status colors for workflow efficiency', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const optimalBadge = screen.getByText('optimal');
      expect(optimalBadge).toHaveClass('bg-green-100', 'text-green-800');

      const needsAttentionBadge = screen.getByText('needs-attention');
      expect(needsAttentionBadge).toHaveClass('bg-yellow-100', 'text-yellow-800');

      const criticalBadge = screen.getByText('critical');
      expect(criticalBadge).toHaveClass('bg-red-100', 'text-red-800');
    });
  });

  it('should display process bottlenecks', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Process Bottlenecks')).toBeInTheDocument();
      expect(screen.getByText('User Onboarding')).toBeInTheDocument();
      expect(screen.getByText('Account Verification')).toBeInTheDocument();
      expect(screen.getByText('24h wait')).toBeInTheDocument();
      expect(screen.getByText('15x/week')).toBeInTheDocument();
      expect(screen.getByText('high impact')).toBeInTheDocument();
    });
  });

  it('should display optimization opportunities', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Optimization Opportunities')).toBeInTheDocument();
      expect(screen.getByText('65%')).toBeInTheDocument(); // Current efficiency
      expect(screen.getByText('85%')).toBeInTheDocument(); // Proposed efficiency
      expect(screen.getByText('$125,000 ROI')).toBeInTheDocument();
      expect(screen.getByText('high priority')).toBeInTheDocument();
    });
  });

  it('should handle optimization implementation', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const implementButtons = screen.getAllByText('Implement');
      fireEvent.click(implementButtons[0]);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/process-analyst/optimizations/opt1/implement');
  });

  it('should show correct priority colors for optimizations', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const highPriorityBadges = screen.getAllByText('high priority');
      expect(highPriorityBadges[0]).toHaveClass('bg-red-100', 'text-red-800');
    });
  });

  it('should show correct efficiency colors', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      // High efficiency (85%) should be green
      const highEfficiency = screen.getByText('85%');
      expect(highEfficiency).toHaveClass('text-green-600');

      // Medium efficiency (65%) should be yellow
      const mediumEfficiency = screen.getByText('65%');
      expect(mediumEfficiency).toHaveClass('text-yellow-600');
    });
  });

  it('should handle PDD generation from workflow', async () => {
    mockApi.post.mockResolvedValueOnce({
      data: { id: 'doc1', title: 'Generated PDD' }
    });

    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const generateButtons = screen.getAllByText('Generate PDD');
      fireEvent.click(generateButtons[0]);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/documents/generate', {
      type: 'PDD',
      sourceType: 'process',
      sourceId: 'workflow1',
      template: 'process-pdd-template'
    });

    await waitFor(() => {
      expect(window.location.href).toBe('/documents/doc1/edit');
    });
  });

  it('should open PDD creation modal', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const createProcessMapButton = screen.getByText('Create Process Map');
      fireEvent.click(createProcessMapButton);
    });

    expect(screen.getByText('Generate Process Definition Document')).toBeInTheDocument();
    expect(screen.getByText('Create a new PDD from process analysis or start from scratch with a template.')).toBeInTheDocument();
  });

  it('should handle PDD generation from critical process', async () => {
    mockApi.post.mockResolvedValueOnce({
      data: { id: 'doc1', title: 'Generated PDD' }
    });

    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const createProcessMapButton = screen.getByText('Create Process Map');
      fireEvent.click(createProcessMapButton);
    });

    const fromCriticalProcessButton = screen.getByText('From Critical Process');
    fireEvent.click(fromCriticalProcessButton);

    expect(mockApi.post).toHaveBeenCalledWith('/documents/generate', {
      type: 'PDD',
      sourceType: 'process',
      sourceId: 'workflow3', // Critical process
      template: 'process-pdd-template'
    });

    await waitFor(() => {
      expect(window.location.href).toBe('/documents/doc1/edit');
    });
  });

  it('should handle template-based PDD creation', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const createProcessMapButton = screen.getByText('Create Process Map');
      fireEvent.click(createProcessMapButton);
    });

    const startFromTemplateButton = screen.getByText('Start from Template');
    fireEvent.click(startFromTemplateButton);

    expect(window.location.href).toBe('/documents/create?type=PDD&template=process-pdd-template');
  });

  it('should display quick actions', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Quick Actions')).toBeInTheDocument();
      expect(screen.getByText('Manage PDD Templates')).toBeInTheDocument();
      expect(screen.getByText('Process Analytics')).toBeInTheDocument();
      expect(screen.getByText('Efficiency Report')).toBeInTheDocument();
    });
  });

  it('should handle quick action navigation', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const templatesButton = screen.getByText('Manage PDD Templates');
      fireEvent.click(templatesButton);
    });

    expect(window.location.href).toBe('/documents/templates?type=PDD');
  });

  it('should show loading state', () => {
    mockApi.get.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<ProcessAnalystDashboardPage />);

    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('should handle API errors gracefully', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockApi.get.mockRejectedValue(new Error('API Error'));

    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load Process Analyst dashboard data:', expect.any(Error));
    });

    consoleSpy.mockRestore();
  });

  it('should display trend icons for metrics', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getAllByTestId('arrow-trending-up-icon')).toHaveLength(3); // Up trends
      // Stable trend doesn't show an icon
    });
  });

  it('should show bottleneck count in workflow efficiency', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('2 identified')).toBeInTheDocument(); // First workflow has 2 bottlenecks
      expect(screen.getByText('3 identified')).toBeInTheDocument(); // Second workflow has 3 bottlenecks
    });
  });

  it('should display ROI with currency formatting', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('$125,000 ROI')).toBeInTheDocument();
      expect(screen.getByText('$200,000 ROI')).toBeInTheDocument();
    });
  });

  it('should show impact badges with correct colors', async () => {
    render(<ProcessAnalystDashboardPage />);

    await waitFor(() => {
      const highImpactBadge = screen.getByText('high impact');
      expect(highImpactBadge).toHaveClass('bg-red-100', 'text-red-800');

      const mediumImpactBadge = screen.getByText('medium impact');
      expect(mediumImpactBadge).toHaveClass('bg-yellow-100', 'text-yellow-800');
    });
  });
});