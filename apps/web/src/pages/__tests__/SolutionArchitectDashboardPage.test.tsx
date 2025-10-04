import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import SolutionArchitectDashboardPage from '../SolutionArchitectDashboardPage';
import { useAuth } from '../../contexts/AuthContext';
import { useApi } from '../../hooks/useApi';

// Mock dependencies
vi.mock('../../contexts/AuthContext');
vi.mock('../../hooks/useApi');
vi.mock('@heroicons/react/24/outline', () => ({
  CpuChipIcon: () => <div data-testid="cpu-chip-icon" />,
  ShieldCheckIcon: () => <div data-testid="shield-check-icon" />,
  ExclamationTriangleIcon: () => <div data-testid="exclamation-triangle-icon" />,
  ChartBarIcon: () => <div data-testid="chart-bar-icon" />,
  DocumentTextIcon: () => <div data-testid="document-text-icon" />,
  ServerIcon: () => <div data-testid="server-icon" />,
  CloudIcon: () => <div data-testid="cloud-icon" />,
  BugAntIcon: () => <div data-testid="bug-ant-icon" />,
  ArrowPathIcon: () => <div data-testid="arrow-path-icon" />
}));

const mockUseAuth = useAuth as vi.MockedFunction<typeof useAuth>;
const mockUseApi = useApi as vi.MockedFunction<typeof useApi>;

const mockUser = {
  id: 'user1',
  name: 'Sarah Wilson',
  email: 'sarah@example.com',
  orgId: 'org1',
  role: 'ADMIN'
};

const mockMetrics = [
  {
    id: 'system-health',
    name: 'System Health',
    value: '98%',
    change: 2,
    trend: 'up' as const,
    status: 'healthy' as const
  },
  {
    id: 'avg-response-time',
    name: 'Avg Response Time',
    value: '145ms',
    change: -8,
    trend: 'up' as const,
    status: 'healthy' as const
  },
  {
    id: 'technical-debt',
    name: 'Technical Debt Items',
    value: 12,
    change: -15,
    trend: 'up' as const,
    status: 'warning' as const
  },
  {
    id: 'critical-risks',
    name: 'Critical Risks',
    value: 2,
    change: 0,
    trend: 'stable' as const,
    status: 'warning' as const
  }
];

const mockSystemHealth = [
  {
    id: 'system1',
    system: 'Authentication Service',
    status: 'healthy' as const,
    uptime: 99.8,
    responseTime: 120,
    errorRate: 0.2,
    lastCheck: '2024-01-15T10:00:00Z',
    dependencies: ['User Database', 'Session Store']
  },
  {
    id: 'system2',
    system: 'API Gateway',
    status: 'degraded' as const,
    uptime: 98.5,
    responseTime: 250,
    errorRate: 1.5,
    lastCheck: '2024-01-15T10:00:00Z',
    dependencies: ['Load Balancer', 'Service Discovery']
  },
  {
    id: 'system3',
    system: 'Database Cluster',
    status: 'down' as const,
    uptime: 95.2,
    responseTime: 800,
    errorRate: 8.5,
    lastCheck: '2024-01-15T10:00:00Z',
    dependencies: ['Primary DB', 'Replica DB', 'Backup System']
  }
];

const mockTechnicalDebt = [
  {
    id: 'debt1',
    component: 'Authentication Service',
    type: 'security' as const,
    severity: 'high' as const,
    description: 'Legacy authentication method without MFA support',
    estimatedEffort: 40,
    impact: 'Security vulnerability and compliance risk',
    recommendations: ['Implement OAuth 2.0', 'Add MFA', 'Update session management']
  },
  {
    id: 'debt2',
    component: 'Database Layer',
    type: 'performance' as const,
    severity: 'medium' as const,
    description: 'N+1 query problems in user data fetching',
    estimatedEffort: 16,
    impact: 'Slow response times and increased database load',
    recommendations: ['Implement query optimization', 'Add database indexing']
  }
];

const mockTechnicalRisks = [
  {
    id: 'risk1',
    risk: 'Single Point of Failure in Database',
    category: 'reliability' as const,
    probability: 'medium' as const,
    impact: 'high' as const,
    mitigation: ['Implement database clustering', 'Set up automated backups'],
    owner: 'DevOps Team',
    dueDate: '2024-03-15'
  },
  {
    id: 'risk2',
    risk: 'Outdated Dependencies with Security Vulnerabilities',
    category: 'security' as const,
    probability: 'high' as const,
    impact: 'high' as const,
    mitigation: ['Update all dependencies', 'Implement vulnerability scanning'],
    owner: 'Security Team',
    dueDate: '2024-02-28'
  }
];

const mockSystemIntegrations = [
  {
    id: 'int1',
    fromSystem: 'Web Application',
    toSystem: 'Authentication Service',
    type: 'api' as const,
    status: 'active' as const,
    dataFlow: 'bidirectional' as const,
    dependencies: ['User Database', 'Session Store']
  },
  {
    id: 'int2',
    fromSystem: 'API Gateway',
    toSystem: 'Microservices',
    type: 'api' as const,
    status: 'active' as const,
    dataFlow: 'bidirectional' as const,
    dependencies: ['Load Balancer', 'Service Discovery']
  },
  {
    id: 'int3',
    fromSystem: 'Legacy System',
    toSystem: 'File Transfer Service',
    type: 'file-transfer' as const,
    status: 'deprecated' as const,
    dataFlow: 'unidirectional' as const,
    dependencies: ['FTP Server']
  }
];

const mockApi = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn()
};

describe('SolutionArchitectDashboardPage', () => {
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
        case '/solution-architect/metrics':
          return Promise.resolve({ data: mockMetrics });
        case '/solution-architect/system-health':
          return Promise.resolve({ data: mockSystemHealth });
        case '/solution-architect/technical-debt':
          return Promise.resolve({ data: mockTechnicalDebt });
        case '/solution-architect/technical-risks':
          return Promise.resolve({ data: mockTechnicalRisks });
        case '/solution-architect/system-integrations':
          return Promise.resolve({ data: mockSystemIntegrations });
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

  it('should render Solution Architect dashboard with user greeting', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Solution Architect Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Welcome back, Sarah Wilson. Monitor system health and manage technical architecture.')).toBeInTheDocument();
    });
  });

  it('should display architecture metrics cards', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('System Health')).toBeInTheDocument();
      expect(screen.getByText('98%')).toBeInTheDocument();
      expect(screen.getByText('+2%')).toBeInTheDocument();

      expect(screen.getByText('Avg Response Time')).toBeInTheDocument();
      expect(screen.getByText('145ms')).toBeInTheDocument();
      expect(screen.getByText('-8%')).toBeInTheDocument();

      expect(screen.getByText('Technical Debt Items')).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByText('-15%')).toBeInTheDocument();

      expect(screen.getByText('Critical Risks')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });
  });

  it('should show correct status colors for metrics', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      // System Health should have green border (healthy)
      const systemHealthCard = screen.getByText('System Health').closest('div');
      expect(systemHealthCard).toHaveClass('border-green-500');

      // Technical Debt should have yellow border (warning)
      const technicalDebtCard = screen.getByText('Technical Debt Items').closest('div');
      expect(technicalDebtCard).toHaveClass('border-yellow-500');
    });
  });

  it('should display system health monitoring table', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('System Health & Monitoring')).toBeInTheDocument();
      expect(screen.getByText('Authentication Service')).toBeInTheDocument();
      expect(screen.getByText('API Gateway')).toBeInTheDocument();
      expect(screen.getByText('Database Cluster')).toBeInTheDocument();
      
      expect(screen.getByText('99.8%')).toBeInTheDocument(); // Uptime
      expect(screen.getByText('120ms')).toBeInTheDocument(); // Response time
      expect(screen.getByText('0.2%')).toBeInTheDocument(); // Error rate
    });
  });

  it('should show correct status badges for systems', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const healthyBadge = screen.getByText('healthy');
      expect(healthyBadge).toHaveClass('bg-green-100', 'text-green-800');

      const degradedBadge = screen.getByText('degraded');
      expect(degradedBadge).toHaveClass('bg-yellow-100', 'text-yellow-800');

      const downBadge = screen.getByText('down');
      expect(downBadge).toHaveClass('bg-red-100', 'text-red-800');
    });
  });

  it('should display technical debt items', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Technical Debt')).toBeInTheDocument();
      expect(screen.getByText('Authentication Service')).toBeInTheDocument();
      expect(screen.getByText('Legacy authentication method without MFA support')).toBeInTheDocument();
      expect(screen.getByText('40h effort')).toBeInTheDocument();
    });
  });

  it('should show correct severity colors for technical debt', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const highSeverityBadge = screen.getByText('high');
      expect(highSeverityBadge).toHaveClass('bg-orange-100', 'text-orange-800');

      const mediumSeverityBadge = screen.getByText('medium');
      expect(mediumSeverityBadge).toHaveClass('bg-yellow-100', 'text-yellow-800');
    });
  });

  it('should handle technical debt addressing', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const addressButtons = screen.getAllByText('Address');
      fireEvent.click(addressButtons[0]);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/solution-architect/technical-debt/debt1/address');
  });

  it('should display technical risks', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Technical Risks')).toBeInTheDocument();
      expect(screen.getByText('Single Point of Failure in Database')).toBeInTheDocument();
      expect(screen.getByText('Outdated Dependencies with Security Vulnerabilities')).toBeInTheDocument();
      expect(screen.getByText('DevOps Team')).toBeInTheDocument();
      expect(screen.getByText('Due: 2024-03-15')).toBeInTheDocument();
    });
  });

  it('should show correct risk scores', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      // medium probability (2) * high impact (3) = 6 (high risk)
      const highRiskBadge = screen.getByText('Risk: 6');
      expect(highRiskBadge).toHaveClass('bg-red-100', 'text-red-800');

      // high probability (3) * high impact (3) = 9 (critical risk)
      const criticalRiskBadge = screen.getByText('Risk: 9');
      expect(criticalRiskBadge).toHaveClass('bg-red-100', 'text-red-800');
    });
  });

  it('should handle risk mitigation', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const mitigateButtons = screen.getAllByText('Mitigate');
      fireEvent.click(mitigateButtons[0]);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/solution-architect/technical-risks/risk1/mitigate');
  });

  it('should display system integration map', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('System Integration Map')).toBeInTheDocument();
      expect(screen.getByText('Web Application → Authentication Service')).toBeInTheDocument();
      expect(screen.getByText('API Gateway → Microservices')).toBeInTheDocument();
      expect(screen.getByText('Legacy System → File Transfer Service')).toBeInTheDocument();
    });
  });

  it('should show integration details', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Type: api')).toBeInTheDocument();
      expect(screen.getByText('Data Flow: bidirectional')).toBeInTheDocument();
      expect(screen.getByText('Dependencies: 2')).toBeInTheDocument();
    });
  });

  it('should handle tech spec generation from system', async () => {
    mockApi.post.mockResolvedValueOnce({
      data: { id: 'doc1', title: 'Generated Tech Spec' }
    });

    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const generateButtons = screen.getAllByText('Generate Spec');
      fireEvent.click(generateButtons[0]);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/documents/generate', {
      type: 'TRD',
      sourceType: 'system',
      sourceId: 'system1',
      template: 'sa-tech-spec-template'
    });

    await waitFor(() => {
      expect(window.location.href).toBe('/documents/doc1/edit');
    });
  });

  it('should open tech spec creation modal', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const createArchDocButton = screen.getByText('Create Architecture Doc');
      fireEvent.click(createArchDocButton);
    });

    expect(screen.getByText('Generate Technical Specification')).toBeInTheDocument();
    expect(screen.getByText('Create a new technical specification document from system analysis or start from scratch.')).toBeInTheDocument();
  });

  it('should handle tech spec generation from system analysis', async () => {
    mockApi.post.mockResolvedValueOnce({
      data: { id: 'doc1', title: 'Generated Tech Spec' }
    });

    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const createArchDocButton = screen.getByText('Create Architecture Doc');
      fireEvent.click(createArchDocButton);
    });

    const fromSystemAnalysisButton = screen.getByText('From System Analysis');
    fireEvent.click(fromSystemAnalysisButton);

    expect(mockApi.post).toHaveBeenCalledWith('/documents/generate', {
      type: 'TRD',
      sourceType: 'system',
      sourceId: 'system3', // Down system (critical)
      template: 'sa-tech-spec-template'
    });

    await waitFor(() => {
      expect(window.location.href).toBe('/documents/doc1/edit');
    });
  });

  it('should handle template-based tech spec creation', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const createArchDocButton = screen.getByText('Create Architecture Doc');
      fireEvent.click(createArchDocButton);
    });

    const startFromTemplateButton = screen.getByText('Start from Template');
    fireEvent.click(startFromTemplateButton);

    expect(window.location.href).toBe('/documents/create?type=TRD&template=sa-tech-spec-template');
  });

  it('should display quick actions', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Quick Actions')).toBeInTheDocument();
      expect(screen.getByText('Manage Tech Specs')).toBeInTheDocument();
      expect(screen.getByText('Architecture Analytics')).toBeInTheDocument();
      expect(screen.getByText('System Health Report')).toBeInTheDocument();
    });
  });

  it('should handle quick action navigation', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const techSpecsButton = screen.getByText('Manage Tech Specs');
      fireEvent.click(techSpecsButton);
    });

    expect(window.location.href).toBe('/documents/templates?type=TRD');
  });

  it('should show loading state', () => {
    mockApi.get.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<SolutionArchitectDashboardPage />);

    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('should handle API errors gracefully', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockApi.get.mockRejectedValue(new Error('API Error'));

    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load Solution Architect dashboard data:', expect.any(Error));
    });

    consoleSpy.mockRestore();
  });

  it('should highlight high error rates in system health', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      const highErrorRate = screen.getByText('8.5%');
      expect(highErrorRate).toHaveClass('text-red-600', 'font-semibold');

      const lowErrorRate = screen.getByText('0.2%');
      expect(lowErrorRate).toHaveClass('text-gray-600');
    });
  });

  it('should show system dependencies count', async () => {
    render(<SolutionArchitectDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('2 systems')).toBeInTheDocument(); // Authentication Service dependencies
      expect(screen.getByText('3 systems')).toBeInTheDocument(); // Database Cluster dependencies
    });
  });
});