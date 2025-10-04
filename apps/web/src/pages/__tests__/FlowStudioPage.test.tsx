import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { FlowStudioPage } from '../FlowStudioPage';

// Mock React Flow
vi.mock('reactflow', () => ({
  __esModule: true,
  default: ({ children, ...props }: any) => (
    <div data-testid="react-flow" {...props}>
      {children}
    </div>
  ),
  ReactFlowProvider: ({ children }: any) => <div>{children}</div>,
  useNodesState: () => [[], vi.fn(), vi.fn()],
  useEdgesState: () => [[], vi.fn(), vi.fn()],
  addEdge: vi.fn(),
  Controls: () => <div data-testid="flow-controls" />,
  MiniMap: () => <div data-testid="flow-minimap" />,
  Background: () => <div data-testid="flow-background" />,
  BackgroundVariant: { Dots: 'dots' },
  Panel: ({ children }: any) => <div data-testid="flow-panel">{children}</div>,
  useReactFlow: () => ({
    getNodes: vi.fn(() => []),
    getEdges: vi.fn(() => []),
    fitView: vi.fn(),
  }),
  getRectOfNodes: vi.fn(() => ({ x: 0, y: 0, width: 100, height: 100 })),
  getTransformForBounds: vi.fn(() => ({ x: 0, y: 0, zoom: 1 })),
}));

// Mock API hook
const mockApi = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
};

vi.mock('../hooks/useApi', () => ({
  useApi: () => ({ api: mockApi }),
}));

// Mock toast utility
vi.mock('../utils/toast', () => ({
  Toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

// Mock router hooks
const mockNavigate = vi.fn();
const mockUseParams = vi.fn(() => ({ flowId: 'new' }));
const mockUseSearchParams = vi.fn(() => [new URLSearchParams()]);

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: mockUseParams,
    useSearchParams: mockUseSearchParams,
  };
});

const renderFlowStudio = () => {
  return render(
    <BrowserRouter>
      <FlowStudioPage />
    </BrowserRouter>
  );
};

describe('FlowStudioPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render Flow Studio page', () => {
    renderFlowStudio();
    
    expect(screen.getByText('Flow Studio')).toBeInTheDocument();
    expect(screen.getByText('Design and optimize your process flows with AI assistance')).toBeInTheDocument();
  });

  it('should render flow tabs', () => {
    renderFlowStudio();
    
    expect(screen.getByText('As-Is Process')).toBeInTheDocument();
    expect(screen.getByText('To-Be Process')).toBeInTheDocument();
    expect(screen.getByText('Comparison')).toBeInTheDocument();
  });

  it('should render React Flow canvas', () => {
    renderFlowStudio();
    
    expect(screen.getByTestId('react-flow')).toBeInTheDocument();
    expect(screen.getByTestId('flow-controls')).toBeInTheDocument();
    expect(screen.getByTestId('flow-minimap')).toBeInTheDocument();
  });

  it('should show generation modal when generate button is clicked', async () => {
    renderFlowStudio();
    
    const generateButton = screen.getByText('Generate');
    fireEvent.click(generateButton);
    
    await waitFor(() => {
      expect(screen.getByText('Generate Process Flow')).toBeInTheDocument();
    });
  });

  it('should show toolbox when in edit mode', async () => {
    renderFlowStudio();
    
    const editButton = screen.getByText('Edit');
    fireEvent.click(editButton);
    
    await waitFor(() => {
      expect(screen.getByText('Components')).toBeInTheDocument();
      expect(screen.getByText('Process')).toBeInTheDocument();
      expect(screen.getByText('Decision')).toBeInTheDocument();
    });
  });

  it('should switch between tabs', async () => {
    renderFlowStudio();
    
    const toBeTab = screen.getByText('To-Be Process');
    fireEvent.click(toBeTab);
    
    // Tab switching should work without errors
    expect(toBeTab).toBeInTheDocument();
    
    const comparisonTab = screen.getByText('Comparison');
    fireEvent.click(comparisonTab);
    
    expect(comparisonTab).toBeInTheDocument();
  });

  it('should handle flow generation', async () => {
    mockApi.post.mockResolvedValue({
      data: {
        id: 'test-flow-123',
        flowPair: {
          asIs: {
            nodes: [{ id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } }],
            edges: [],
            metadata: { title: 'Test As-Is', lastUpdated: new Date().toISOString() }
          },
          toBe: {
            nodes: [{ id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } }],
            edges: [],
            metadata: { title: 'Test To-Be', improvements: [], lastUpdated: new Date().toISOString() }
          },
          rationale: [],
          implementationPlan: []
        }
      }
    });

    renderFlowStudio();
    
    // Open generation modal
    const generateButton = screen.getByText('Generate');
    fireEvent.click(generateButton);
    
    await waitFor(() => {
      expect(screen.getByText('Generate Process Flow')).toBeInTheDocument();
    });
    
    // Fill in generation form
    const sourceSelect = screen.getByDisplayValue('Meeting Notes');
    const inputTextarea = screen.getByPlaceholderText('Paste your meeting notes here...');
    const generateFlowButton = screen.getByRole('button', { name: /Generate Flow/i });
    
    fireEvent.change(inputTextarea, { target: { value: 'Test process notes' } });
    fireEvent.click(generateFlowButton);
    
    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith('/ai/flows/generate', {
        source: 'notes',
        input: 'Test process notes',
        projectId: undefined
      });
    });
  });

  it('should handle export functionality', async () => {
    // Mock URL.createObjectURL and related functions
    global.URL.createObjectURL = vi.fn(() => 'mock-url');
    global.URL.revokeObjectURL = vi.fn();
    
    const mockClick = vi.fn();
    const mockLink = {
      href: '',
      download: '',
      click: mockClick,
    };
    
    vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
      if (tagName === 'a') {
        return mockLink as any;
      }
      return document.createElement(tagName);
    });

    renderFlowStudio();
    
    const exportPngButton = screen.getByText('PNG');
    fireEvent.click(exportPngButton);
    
    await waitFor(() => {
      expect(mockClick).toHaveBeenCalled();
    });
  });

  it('should load existing flow when flowId is provided', async () => {
    mockUseParams.mockReturnValue({ flowId: 'existing-flow-123' });
    mockApi.get.mockResolvedValue({
      data: {
        id: 'existing-flow-123',
        flowPair: {
          asIs: {
            nodes: [{ id: '1', label: 'Existing Start', kind: 'start', position: { x: 100, y: 100 } }],
            edges: [],
            metadata: { title: 'Existing As-Is', lastUpdated: new Date().toISOString() }
          },
          toBe: {
            nodes: [{ id: '1', label: 'Existing Start', kind: 'start', position: { x: 100, y: 100 } }],
            edges: [],
            metadata: { title: 'Existing To-Be', improvements: [], lastUpdated: new Date().toISOString() }
          }
        }
      }
    });

    renderFlowStudio();
    
    await waitFor(() => {
      expect(mockApi.get).toHaveBeenCalledWith('/ai/flows/existing-flow-123');
    });
  });

  it('should handle API errors gracefully', async () => {
    mockApi.post.mockRejectedValue(new Error('API Error'));
    
    renderFlowStudio();
    
    // Open generation modal
    const generateButton = screen.getByText('Generate');
    fireEvent.click(generateButton);
    
    await waitFor(() => {
      expect(screen.getByText('Generate Process Flow')).toBeInTheDocument();
    });
    
    // Fill and submit form
    const inputTextarea = screen.getByPlaceholderText('Paste your meeting notes here...');
    const generateFlowButton = screen.getByRole('button', { name: /Generate Flow/i });
    
    fireEvent.change(inputTextarea, { target: { value: 'Test notes' } });
    fireEvent.click(generateFlowButton);
    
    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalled();
    });
    
    // Should handle error without crashing
    expect(screen.getByText('Generate Process Flow')).toBeInTheDocument();
  });

  it('should validate generation input', () => {
    renderFlowStudio();
    
    // Open generation modal
    const generateButton = screen.getByText('Generate');
    fireEvent.click(generateButton);
    
    // Generate button should be disabled without input
    const generateFlowButton = screen.getByRole('button', { name: /Generate Flow/i });
    expect(generateFlowButton).toBeDisabled();
    
    // Add input
    const inputTextarea = screen.getByPlaceholderText('Paste your meeting notes here...');
    fireEvent.change(inputTextarea, { target: { value: 'Test input' } });
    
    // Generate button should be enabled
    expect(generateFlowButton).not.toBeDisabled();
  });
});