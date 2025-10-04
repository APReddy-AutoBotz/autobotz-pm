import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import BADashboardPage from '../BADashboardPage';
import { useAuth } from '../../contexts/AuthContext';
import { useApi } from '../../hooks/useApi';

// Mock dependencies
vi.mock('../../contexts/AuthContext');
vi.mock('../../hooks/useApi');
vi.mock('@heroicons/react/24/outline', () => ({
  DocumentCheckIcon: () => <div data-testid="document-check-icon" />,
  UserGroupIcon: () => <div data-testid="user-group-icon" />,
  ClipboardDocumentListIcon: () => <div data-testid="clipboard-document-list-icon" />,
  ExclamationTriangleIcon: () => <div data-testid="exclamation-triangle-icon" />,
  CheckCircleIcon: () => <div data-testid="check-circle-icon" />,
  XCircleIcon: () => <div data-testid="x-circle-icon" />,
  ClockIcon: () => <div data-testid="clock-icon" />
}));

const mockUseAuth = useAuth as vi.MockedFunction<typeof useAuth>;
const mockUseApi = useApi as vi.MockedFunction<typeof useApi>;

const mockUser = {
  id: 'user1',
  name: 'Jane Smith',
  email: 'jane@example.com',
  orgId: 'org1',
  role: 'ADMIN'
};

const mockMetrics = [
  {
    id: 'total-requirements',
    name: 'Total Requirements',
    value: 45,
    change: 12,
    trend: 'up' as const
  },
  {
    id: 'approval-rate',
    name: 'Approval Rate',
    value: 85,
    change: 5,
    trend: 'up' as const
  },
  {
    id: 'implementation-rate',
    name: 'Implementation Rate',
    value: 72,
    change: -3,
    trend: 'down' as const
  },
  {
    id: 'pending-approvals',
    name: 'Pending Approvals',
    value: 8,
    change: 0,
    trend: 'stable' as const
  }
];

const mockTraceabilityMatrix = [
  {
    id: 'req1',
    requirement: 'User authentication system',
    source: 'Stakeholder Workshop',
    status: 'approved',
    stakeholder: 'John Doe',
    priority: 'high',
    linkedTasks: 5
  },
  {
    id: 'req2',
    requirement: 'Data export functionality',
    source: 'Business Analysis',
    status: 'implemented',
    stakeholder: 'Jane Smith',
    priority: 'medium',
    linkedTasks: 3
  }
];

const mockStakeholderRequirements = [
  {
    id: 'sreq1',
    stakeholder: 'John Doe',
    requirement: 'Need mobile app support',
    status: 'pending' as const,
    submittedDate: '2024-01-15',
    priority: 'high'
  },
  {
    id: 'sreq2',
    stakeholder: 'Alice Johnson',
    requirement: 'Bulk data import feature',
    status: 'approved' as const,
    submittedDate: '2024-01-14',
    priority: 'medium'
  },
  {
    id: 'sreq3',
    stakeholder: 'Bob Wilson',
    requirement: 'Advanced reporting dashboard',
    status: 'clarification' as const,
    submittedDate: '2024-01-13',
    priority: 'low'
  }
];

const mockGapAnalysis = [
  {
    id: 'gap1',
    area: 'Security',
    currentState: 'Basic authentication',
    desiredState: 'Multi-factor authentication',
    gap: 'Missing MFA implementation',
    impact: 'high' as const,
    effort: 'medium' as const,
    recommendations: ['Implement TOTP', 'Add backup codes']
  },
  {
    id: 'gap2',
    area: 'Performance',
    currentState: 'Manual processes',
    desiredState: 'Automated workflows',
    gap: 'No automation framework',
    impact: 'medium' as const,
    effort: 'high' as const,
    recommendations: ['Build automation engine', 'Create workflow templates']
  }
];

const mockApi = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn()
};

describe('BADashboardPage', () => {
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
        case '/ba/metrics':
          return Promise.resolve({ data: mockMetrics });
        case '/ba/traceability-matrix':
          return Promise.resolve({ data: mockTraceabilityMatrix });
        case '/ba/stakeholder-requirements':
          return Promise.resolve({ data: mockStakeholderRequirements });
        case '/ba/gap-analysis':
          return Promise.resolve({ data: mockGapAnalysis });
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

  it('should render BA dashboard with user greeting', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Business Analyst Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Welcome back, Jane Smith. Manage requirements and stakeholder communications.')).toBeInTheDocument();
    });
  });

  it('should display BA metrics cards', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Total Requirements')).toBeInTheDocument();
      expect(screen.getByText('45')).toBeInTheDocument();
      expect(screen.getByText('+12%')).toBeInTheDocument();

      expect(screen.getByText('Approval Rate')).toBeInTheDocument();
      expect(screen.getByText('85')).toBeInTheDocument();
      expect(screen.getByText('+5%')).toBeInTheDocument();

      expect(screen.getByText('Implementation Rate')).toBeInTheDocument();
      expect(screen.getByText('72')).toBeInTheDocument();
      expect(screen.getByText('-3%')).toBeInTheDocument();

      expect(screen.getByText('Pending Approvals')).toBeInTheDocument();
      expect(screen.getByText('8')).toBeInTheDocument();
    });
  });

  it('should display requirements traceability matrix', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Requirements Traceability Matrix')).toBeInTheDocument();
      expect(screen.getByText('User authentication system')).toBeInTheDocument();
      expect(screen.getByText('Data export functionality')).toBeInTheDocument();
      expect(screen.getByText('Source: Stakeholder Workshop')).toBeInTheDocument();
      expect(screen.getByText('5 tasks')).toBeInTheDocument();
    });
  });

  it('should display stakeholder requirements', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Stakeholder Requirements')).toBeInTheDocument();
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('Need mobile app support')).toBeInTheDocument();
      expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
      expect(screen.getByText('Bulk data import feature')).toBeInTheDocument();
    });
  });

  it('should show approve and clarify buttons for pending requirements', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const approveButtons = screen.getAllByText('Approve');
      const clarifyButtons = screen.getAllByText('Clarify');
      
      expect(approveButtons).toHaveLength(1); // Only one pending requirement
      expect(clarifyButtons).toHaveLength(1);
    });
  });

  it('should handle requirement approval', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const approveButton = screen.getByText('Approve');
      fireEvent.click(approveButton);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/ba/stakeholder-requirements/sreq1/approve');
  });

  it('should handle clarification request', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const clarifyButton = screen.getByText('Clarify');
      fireEvent.click(clarifyButton);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/ba/stakeholder-requirements/sreq1/clarification', {
      message: 'Please provide more details'
    });
  });

  it('should display status icons for different requirement states', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId('check-circle-icon')).toBeInTheDocument(); // Approved
      expect(screen.getByTestId('exclamation-triangle-icon')).toBeInTheDocument(); // Clarification
    });
  });

  it('should display gap analysis', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Gap Analysis')).toBeInTheDocument();
      expect(screen.getByText('Security')).toBeInTheDocument();
      expect(screen.getByText('Missing MFA implementation')).toBeInTheDocument();
      expect(screen.getByText('high impact')).toBeInTheDocument();
      expect(screen.getByText('medium effort')).toBeInTheDocument();
    });
  });

  it('should show correct priority colors', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const highPriorityBadges = screen.getAllByText('high');
      expect(highPriorityBadges[0]).toHaveClass('bg-orange-100', 'text-orange-800');

      const mediumPriorityBadges = screen.getAllByText('medium');
      expect(mediumPriorityBadges[0]).toHaveClass('bg-blue-100', 'text-blue-800');
    });
  });

  it('should open BRD generation modal', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const generateBRDButton = screen.getByText('Generate BRD');
      fireEvent.click(generateBRDButton);
    });

    expect(screen.getByText('Generate Business Requirements Document')).toBeInTheDocument();
    expect(screen.getByText('Create a new BRD from approved requirements or start from scratch with a template.')).toBeInTheDocument();
  });

  it('should handle BRD generation from approved requirements', async () => {
    mockApi.post.mockResolvedValueOnce({
      data: { id: 'doc1', title: 'Generated BRD' }
    });

    render(<BADashboardPage />);

    await waitFor(() => {
      const generateBRDButton = screen.getByText('Generate BRD');
      fireEvent.click(generateBRDButton);
    });

    const fromRequirementsButton = screen.getByText('From Approved Requirements');
    fireEvent.click(fromRequirementsButton);

    expect(mockApi.post).toHaveBeenCalledWith('/documents/generate', {
      type: 'BRD',
      sourceType: 'requirements',
      sourceIds: ['req1'], // Only approved requirements
      template: 'ba-brd-template'
    });

    await waitFor(() => {
      expect(window.location.href).toBe('/documents/doc1/edit');
    });
  });

  it('should handle template-based BRD creation', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const generateBRDButton = screen.getByText('Generate BRD');
      fireEvent.click(generateBRDButton);
    });

    const startFromTemplateButton = screen.getByText('Start from Template');
    fireEvent.click(startFromTemplateButton);

    expect(window.location.href).toBe('/documents/create?type=BRD&template=ba-brd-template');
  });

  it('should display quick actions', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Quick Actions')).toBeInTheDocument();
      expect(screen.getByText('Manage BRD Templates')).toBeInTheDocument();
      expect(screen.getByText('Requirements Analytics')).toBeInTheDocument();
      expect(screen.getByText('Stakeholder Report')).toBeInTheDocument();
    });
  });

  it('should handle quick action navigation', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const templatesButton = screen.getByText('Manage BRD Templates');
      fireEvent.click(templatesButton);
    });

    expect(window.location.href).toBe('/documents/templates?type=BRD');
  });

  it('should show loading state', () => {
    mockApi.get.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<BADashboardPage />);

    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('should handle API errors gracefully', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockApi.get.mockRejectedValue(new Error('API Error'));

    render(<BADashboardPage />);

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load BA dashboard data:', expect.any(Error));
    });

    consoleSpy.mockRestore();
  });

  it('should display correct status badges in traceability matrix', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const approvedBadge = screen.getByText('approved');
      expect(approvedBadge).toHaveClass('bg-blue-100', 'text-blue-800');

      const implementedBadge = screen.getByText('implemented');
      expect(implementedBadge).toHaveClass('bg-green-100', 'text-green-800');
    });
  });

  it('should show correct impact and effort badges in gap analysis', async () => {
    render(<BADashboardPage />);

    await waitFor(() => {
      const highImpactBadge = screen.getByText('high impact');
      expect(highImpactBadge).toHaveClass('bg-red-100', 'text-red-800');

      const mediumEffortBadge = screen.getByText('medium effort');
      expect(mediumEffortBadge).toHaveClass('bg-yellow-100', 'text-yellow-800');
    });
  });
});