import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import PMDashboardPage from '../PMDashboardPage';
import { useAuth } from '../../contexts/AuthContext';
import { useApi } from '../../hooks/useApi';

// Mock dependencies
vi.mock('../../contexts/AuthContext');
vi.mock('../../hooks/useApi');
vi.mock('@heroicons/react/24/outline', () => ({
  ChartBarIcon: () => <div data-testid="chart-bar-icon" />,
  DocumentTextIcon: () => <div data-testid="document-text-icon" />,
  UserGroupIcon: () => <div data-testid="user-group-icon" />,
  ClockIcon: () => <div data-testid="clock-icon" />,
  ExclamationTriangleIcon: () => <div data-testid="exclamation-triangle-icon" />,
  CheckCircleIcon: () => <div data-testid="check-circle-icon" />
}));

const mockUseAuth = useAuth as vi.MockedFunction<typeof useAuth>;
const mockUseApi = useApi as vi.MockedFunction<typeof useApi>;

const mockUser = {
  id: 'user1',
  name: 'John Doe',
  email: 'john@example.com',
  orgId: 'org1',
  role: 'ADMIN'
};

const mockMetrics = [
  {
    id: 'total-features',
    name: 'Total Features',
    value: 25,
    change: 15,
    trend: 'up' as const
  },
  {
    id: 'completion-rate',
    name: 'Completion Rate',
    value: 78,
    change: -5,
    trend: 'down' as const
  },
  {
    id: 'active-projects',
    name: 'Active Projects',
    value: 3,
    change: 0,
    trend: 'stable' as const
  },
  {
    id: 'overdue-items',
    name: 'Overdue Items',
    value: 2,
    change: -1,
    trend: 'up' as const
  }
];

const mockEpics = [
  {
    id: 'epic1',
    title: 'User Authentication Epic',
    status: 'in-progress',
    progress: 65,
    stories: [
      {
        id: 'story1',
        title: 'Login functionality',
        status: 'done',
        points: 5,
        tasks: [
          {
            id: 'task1',
            title: 'Create login form',
            status: 'done',
            assignee: 'John Doe',
            priority: 'high'
          }
        ]
      }
    ],
    stakeholders: ['john@example.com', 'jane@example.com']
  },
  {
    id: 'epic2',
    title: 'Dashboard Features',
    status: 'todo',
    progress: 0,
    stories: [],
    stakeholders: ['bob@example.com']
  }
];

const mockStakeholderUpdates = [
  {
    id: 'update1',
    stakeholder: 'John Doe',
    lastUpdate: '2024-01-15T10:00:00Z',
    status: 'pending' as const
  },
  {
    id: 'update2',
    stakeholder: 'Jane Smith',
    lastUpdate: '2024-01-14T15:30:00Z',
    status: 'sent' as const
  },
  {
    id: 'update3',
    stakeholder: 'Bob Johnson',
    lastUpdate: '2024-01-13T09:15:00Z',
    status: 'acknowledged' as const
  }
];

const mockApi = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn()
};

describe('PMDashboardPage', () => {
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
        case '/pm/metrics':
          return Promise.resolve({ data: mockMetrics });
        case '/pm/epics':
          return Promise.resolve({ data: mockEpics });
        case '/pm/stakeholder-updates':
          return Promise.resolve({ data: mockStakeholderUpdates });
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

  it('should render PM dashboard with user greeting', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Product Manager Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Welcome back, John Doe. Here\'s your product overview.')).toBeInTheDocument();
    });
  });

  it('should display product metrics cards', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Total Features')).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument();
      expect(screen.getByText('+15%')).toBeInTheDocument();

      expect(screen.getByText('Completion Rate')).toBeInTheDocument();
      expect(screen.getByText('78')).toBeInTheDocument();
      expect(screen.getByText('-5%')).toBeInTheDocument();

      expect(screen.getByText('Active Projects')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();

      expect(screen.getByText('Overdue Items')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });
  });

  it('should display epics in product backlog', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Product Backlog')).toBeInTheDocument();
      expect(screen.getByText('User Authentication Epic')).toBeInTheDocument();
      expect(screen.getByText('Dashboard Features')).toBeInTheDocument();
      expect(screen.getByText('65%')).toBeInTheDocument(); // Progress
      expect(screen.getByText('2 stakeholders')).toBeInTheDocument();
    });
  });

  it('should display stakeholder updates', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Stakeholder Updates')).toBeInTheDocument();
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('Jane Smith')).toBeInTheDocument();
      expect(screen.getByText('Bob Johnson')).toBeInTheDocument();
    });
  });

  it('should show send update button for pending updates', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      const sendButtons = screen.getAllByText('Send Update');
      expect(sendButtons).toHaveLength(1); // Only one pending update
    });
  });

  it('should handle sending stakeholder update', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      const sendButton = screen.getByText('Send Update');
      fireEvent.click(sendButton);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/pm/stakeholder-updates/update1/send');
  });

  it('should show status icons for different update states', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId('clock-icon')).toBeInTheDocument(); // Sent status
      expect(screen.getByTestId('check-circle-icon')).toBeInTheDocument(); // Acknowledged status
    });
  });

  it('should handle PRD generation from epic', async () => {
    mockApi.post.mockResolvedValueOnce({
      data: { id: 'doc1', title: 'Generated PRD' }
    });

    render(<PMDashboardPage />);

    await waitFor(() => {
      const generateButtons = screen.getAllByText('Generate PRD');
      fireEvent.click(generateButtons[0]);
    });

    expect(mockApi.post).toHaveBeenCalledWith('/documents/generate', {
      type: 'PRD',
      sourceType: 'epic',
      sourceId: 'epic1',
      template: 'pm-prd-template'
    });

    await waitFor(() => {
      expect(window.location.href).toBe('/documents/doc1/edit');
    });
  });

  it('should open PRD creation modal', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      const createEpicButton = screen.getByText('Create Epic');
      fireEvent.click(createEpicButton);
    });

    expect(screen.getByText('Generate Product Requirements Document')).toBeInTheDocument();
    expect(screen.getByText('Create a new PRD from an epic or start from scratch with a template.')).toBeInTheDocument();
  });

  it('should handle template-based PRD creation', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      const createEpicButton = screen.getByText('Create Epic');
      fireEvent.click(createEpicButton);
    });

    const startFromTemplateButton = screen.getByText('Start from Template');
    fireEvent.click(startFromTemplateButton);

    expect(window.location.href).toBe('/documents/create?type=PRD&template=pm-prd-template');
  });

  it('should display quick actions', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Quick Actions')).toBeInTheDocument();
      expect(screen.getByText('Manage PRD Templates')).toBeInTheDocument();
      expect(screen.getByText('Product Analytics')).toBeInTheDocument();
      expect(screen.getByText('Roadmap Report')).toBeInTheDocument();
    });
  });

  it('should handle quick action navigation', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      const templatesButton = screen.getByText('Manage PRD Templates');
      fireEvent.click(templatesButton);
    });

    expect(window.location.href).toBe('/documents/templates?type=PRD');
  });

  it('should show loading state', () => {
    mockApi.get.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<PMDashboardPage />);

    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('should handle API errors gracefully', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockApi.get.mockRejectedValue(new Error('API Error'));

    render(<PMDashboardPage />);

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load PM dashboard data:', expect.any(Error));
    });

    consoleSpy.mockRestore();
  });

  it('should display correct epic status badges', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      // Check for status badges with correct styling
      const inProgressBadge = screen.getByText('in-progress');
      expect(inProgressBadge).toHaveClass('bg-blue-100', 'text-blue-800');

      const todoBadge = screen.getByText('todo');
      expect(todoBadge).toHaveClass('bg-gray-100', 'text-gray-800');
    });
  });

  it('should show progress bars for epics', async () => {
    render(<PMDashboardPage />);

    await waitFor(() => {
      const progressBars = screen.getAllByRole('progressbar');
      expect(progressBars).toHaveLength(2); // One for each epic
    });
  });
});