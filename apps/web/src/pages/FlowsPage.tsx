import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ProcessFlowDiagram } from '@autobotz-pm/ui';
import { FlowsPage as FlowsPageTemplate } from './_templates/FlowsPage';
import { Card, Button, Badge, Input, Select } from '../components/ui';
import { useApi } from '../hooks/useApi';

// Define types locally since they might not be exported from UI package
interface ProcessNode {
  id: string;
  title: string;
  type: 'start' | 'process' | 'decision' | 'end' | 'subprocess';
  position: { x: number; y: number };
  data: {
    description?: string;
    assignee?: string;
    estimatedTime?: number;
    actualTime?: number;
    status: 'pending' | 'active' | 'completed' | 'blocked';
    metrics?: {
      throughput: number;
      cycleTime: number;
      waitTime: number;
      efficiency: number;
    };
  };
  connections: string[];
}

interface ProcessConnection {
  id: string;
  from: string;
  to: string;
  label?: string;
  condition?: string;
  type: 'normal' | 'conditional' | 'loop';
  metrics?: {
    flowRate: number;
    avgTransitionTime: number;
  };
}

interface Bottleneck {
  nodeId: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  reason: string;
  impact: number;
  suggestions: string[];
}

interface Flow {
  id: string;
  title: string;
  type: 'as-is' | 'to-be' | 'process';
  status: 'draft' | 'review' | 'approved';
  nodes: ProcessNode[];
  connections: ProcessConnection[];
  bottlenecks?: Bottleneck[];
  version: number;
  createdAt: string;
  updatedAt: string;
  author?: {
    name: string;
    id: string;
  };
  projectId?: string;
}

export function FlowsPage() {
  const navigate = useNavigate();
  const { flowId } = useParams();
  const [searchParams] = useSearchParams();
  const { api } = useApi();

  // State management
  const [flow, setFlow] = useState<Flow | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedNode, setSelectedNode] = useState<ProcessNode | null>(null);
  const [zoomLevel, setZoomLevel] = useState(100);

  // Load flow data
  useEffect(() => {
    if (flowId) {
      loadFlow();
    } else {
      // Create new flow
      createNewFlow();
    }
  }, [flowId]);

  const loadFlow = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/flows/${flowId}`);
      setFlow(response.data);
    } catch (err) {
      setError('Failed to load flow');
      console.error('Error loading flow:', err);
    } finally {
      setLoading(false);
    }
  };

  const createNewFlow = async () => {
    const type = searchParams.get('type') as 'as-is' | 'to-be' | 'process' || 'process';
    const projectId = searchParams.get('projectId');
    
    const newFlow: Flow = {
      id: 'new',
      title: 'New Process Flow',
      type,
      status: 'draft',
      nodes: [
        {
          id: 'start',
          title: 'Start',
          type: 'start',
          position: { x: 100, y: 200 },
          data: {
            status: 'pending',
            description: 'Process starting point'
          },
          connections: ['end']
        },
        {
          id: 'end',
          title: 'End',
          type: 'end',
          position: { x: 500, y: 200 },
          data: {
            status: 'pending',
            description: 'Process ending point'
          },
          connections: []
        }
      ],
      connections: [
        {
          id: 'start-end',
          from: 'start',
          to: 'end',
          type: 'normal'
        }
      ],
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      projectId
    };
    
    setFlow(newFlow);
    setIsEditing(true);
  };

  const handleSave = useCallback(async () => {
    if (!flow) return;

    try {
      if (flow.id === 'new') {
        const response = await api.post('/flows', {
          title: flow.title,
          type: flow.type,
          nodes: flow.nodes,
          connections: flow.connections,
          projectId: flow.projectId
        });
        setFlow(response.data);
        navigate(`/app/flows/${response.data.id}`, { replace: true });
      } else {
        const response = await api.put(`/flows/${flow.id}`, {
          title: flow.title,
          nodes: flow.nodes,
          connections: flow.connections
        });
        setFlow(response.data);
      }
    } catch (err) {
      setError('Failed to save flow');
      console.error('Error saving flow:', err);
    }
  }, [flow, api, navigate]);

  const handleExport = useCallback(async (format: 'png' | 'svg' | 'pdf') => {
    if (!flow) return;

    try {
      const response = await api.post(`/flows/${flow.id}/export`, {
        format,
        includeMetadata: true
      });

      // Handle download
      const blob = new Blob([response.data.content], { 
        type: response.data.mimeType 
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${flow.title}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to export flow');
      console.error('Error exporting flow:', err);
    }
  }, [flow, api]);

  const handleNodeUpdate = useCallback((nodeId: string, updates: Partial<ProcessNode>) => {
    if (!flow) return;

    const updatedNodes = flow.nodes.map(node => 
      node.id === nodeId ? { ...node, ...updates } : node
    );
    
    setFlow({ ...flow, nodes: updatedNodes });
  }, [flow]);

  const handleNodeClick = useCallback((node: ProcessNode) => {
    setSelectedNode(node);
  }, []);

  const handleConnectionCreate = useCallback((from: string, to: string) => {
    if (!flow) return;

    const newConnection: ProcessConnection = {
      id: `${from}-${to}`,
      from,
      to,
      type: 'normal'
    };

    setFlow({
      ...flow,
      connections: [...flow.connections, newConnection]
    });
  }, [flow]);

  const handleConnectionDelete = useCallback((connectionId: string) => {
    if (!flow) return;

    setFlow({
      ...flow,
      connections: flow.connections.filter(c => c.id !== connectionId)
    });
  }, [flow]);

  const runBottleneckAnalysis = useCallback(async () => {
    if (!flow) return;

    try {
      const response = await api.post(`/flows/${flow.id}/analyze`);
      setFlow({ ...flow, bottlenecks: response.data.bottlenecks });
    } catch (err) {
      console.error('Error running bottleneck analysis:', err);
    }
  }, [flow, api]);

  const runSimulation = useCallback(() => {
    // Simulation logic would be handled by the ProcessFlowDiagram component
    console.log('Running flow simulation...');
  }, []);

  // Prepare breadcrumbs
  const breadcrumbs = [
    { label: 'Flows', href: '/app/flows' },
    { label: flow ? flow.title : 'New Flow' }
  ];

  // Prepare toolbox content
  const toolbox = isEditing && (
    <div className="space-y-4">
      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-brand-gray uppercase tracking-wide">
          Basic Elements
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <div className="p-3 border border-brand-gray/20 rounded cursor-pointer hover:bg-brand-gray/5 text-center">
            <div className="text-lg mb-1">⚙️</div>
            <div className="text-xs">Process</div>
          </div>
          <div className="p-3 border border-brand-gray/20 rounded cursor-pointer hover:bg-brand-gray/5 text-center">
            <div className="text-lg mb-1">❓</div>
            <div className="text-xs">Decision</div>
          </div>
          <div className="p-3 border border-brand-gray/20 rounded cursor-pointer hover:bg-brand-gray/5 text-center">
            <div className="text-lg mb-1">📋</div>
            <div className="text-xs">Subprocess</div>
          </div>
          <div className="p-3 border border-brand-gray/20 rounded cursor-pointer hover:bg-brand-gray/5 text-center">
            <div className="text-lg mb-1">🏁</div>
            <div className="text-xs">End</div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-brand-gray uppercase tracking-wide">
          Connectors
        </h4>
        <div className="space-y-1">
          <div className="p-2 border border-brand-gray/20 rounded cursor-pointer hover:bg-brand-gray/5 text-xs">
            → Normal Flow
          </div>
          <div className="p-2 border border-brand-gray/20 rounded cursor-pointer hover:bg-brand-gray/5 text-xs">
            ⟲ Conditional
          </div>
          <div className="p-2 border border-brand-gray/20 rounded cursor-pointer hover:bg-brand-gray/5 text-xs">
            ↻ Loop
          </div>
        </div>
      </div>
    </div>
  );

  // Prepare properties panel content
  const propertiesPanel = selectedNode && (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-brand-gray mb-2">
          Title
        </label>
        <Input
          value={selectedNode.title ?? ''}
          onChange={(e) => {
            handleNodeUpdate(selectedNode.id, { title: e.currentTarget.value });
          }}
          placeholder="Node title"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-brand-gray mb-2">
          Description
        </label>
        <textarea
          value={selectedNode.data.description || ''}
          onChange={(e) => {
            handleNodeUpdate(selectedNode.id, {
              data: { ...selectedNode.data, description: e.target.value }
            });
          }}
          placeholder="Node description"
          className="w-full px-3 py-2 border border-brand-gray/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent"
          rows={3}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-brand-gray mb-2">
          Assignee
        </label>
        <Input
          value={selectedNode.data.assignee ?? ''}
          onChange={(e) => {
            handleNodeUpdate(selectedNode.id, {
              data: { ...selectedNode.data, assignee: e.target.value }
            });
          }}
          placeholder="Assignee name"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-brand-gray mb-2">
          Estimated Time (hours)
        </label>
        <Input
          type="number"
          value={selectedNode.data.estimatedTime ?? ''}
          onChange={(e) => {
            handleNodeUpdate(selectedNode.id, {
              data: { ...selectedNode.data, estimatedTime: parseFloat(e.target.value) || 0 }
            });
          }}
          placeholder="0"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-brand-gray mb-2">
          Status
        </label>
        <Select
          value={selectedNode.data.status ?? ''}
          onChange={(value) => {
            handleNodeUpdate(selectedNode.id, {
              data: { ...selectedNode.data, status: value as any }
            });
          }}
        >
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="blocked">Blocked</option>
        </Select>
      </div>
    </div>
  );

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="text-red-500 text-4xl mb-4">⚠️</div>
          <p className="text-red-600 mb-4">{error}</p>
          <Button onClick={() => window.location.reload()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <FlowsPageTemplate
      title={flow ? flow.title : 'New Flow'}
      subtitle={flow ? 'Design and optimize your process flow' : 'Create a new process flow diagram'}
      breadcrumbs={breadcrumbs}
      flowType={flow?.type}
      status={flow?.status}
      toolbox={toolbox}
      propertiesPanel={propertiesPanel}
      isEditing={isEditing}
      onEdit={() => setIsEditing(true)}
      onSave={handleSave}
      onExport={handleExport}
      onShare={() => {/* Implement share functionality */}}
      onZoomIn={() => setZoomLevel(prev => Math.min(200, prev + 10))}
      onZoomOut={() => setZoomLevel(prev => Math.max(50, prev - 10))}
      onReset={() => setZoomLevel(100)}
      onPlay={runSimulation}
      loading={loading}
      canvas={
        flow && (
          <ProcessFlowDiagram
            nodes={flow.nodes}
            connections={flow.connections}
            bottlenecks={flow.bottlenecks}
            showMetrics={true}
            showBottlenecks={true}
            enableEditing={isEditing}
            enableSimulation={true}
            onNodeClick={handleNodeClick}
            onNodeUpdate={handleNodeUpdate}
            onConnectionCreate={handleConnectionCreate}
            onConnectionDelete={handleConnectionDelete}
            onBottleneckAnalysis={runBottleneckAnalysis}
            className="h-full"
          />
        )
      }
    />
  );
}

export default FlowsPage;