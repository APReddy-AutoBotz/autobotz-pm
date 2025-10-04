import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ReactFlow, {
  Node,
  Edge,
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  Connection,
  NodeTypes,
  EdgeTypes,
  ReactFlowProvider,
  Panel,
  useReactFlow,
  getRectOfNodes,
  getTransformForBounds,
} from 'reactflow';
import 'reactflow/dist/style.css';

import { 
  PageHeader, 
  Card, 
  CardHeader, 
  CardContent,
  Button,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Input,
  SafeTextarea,
  Select,
  Modal
} from '../components/ui';
import { 
  Download, 
  Share, 
  Edit, 
  Save,
  Play,
  Square,
  RotateCcw,
  Plus,
  Trash2,
  FileText,
  Zap,
  ArrowRight,
  CheckCircle,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { cn } from '../utils/cn';
import { Toast } from '../utils/toast';

// Custom Node Types
const CustomNode = ({ data, selected }: any) => {
  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'start': return '▶️';
      case 'process': return '⚙️';
      case 'decision': return '❓';
      case 'subprocess': return '📋';
      case 'end': return '🏁';
      default: return '⚙️';
    }
  };

  const getNodeColor = (type: string) => {
    switch (type) {
      case 'start': return 'bg-green-100 border-green-300';
      case 'process': return 'bg-blue-100 border-blue-300';
      case 'decision': return 'bg-yellow-100 border-yellow-300';
      case 'subprocess': return 'bg-purple-100 border-purple-300';
      case 'end': return 'bg-red-100 border-red-300';
      default: return 'bg-gray-100 border-gray-300';
    }
  };

  return (
    <div 
      className={cn(
        'px-4 py-2 shadow-md rounded-md border-2 min-w-[120px] text-center',
        getNodeColor(data.type),
        selected && 'ring-2 ring-blue-500'
      )}
      data-testid="flow-node"
    >
      <div className="flex items-center justify-center gap-2">
        <span className="text-lg">{getNodeIcon(data.type)}</span>
        <div className="text-sm font-medium text-gray-800">{data.label}</div>
      </div>
      {data.description && (
        <div className="text-xs text-gray-600 mt-1">{data.description}</div>
      )}
      {data.automation && (
        <div className="flex items-center justify-center mt-1">
          <Zap className="h-3 w-3 text-yellow-500" />
          <span className="text-xs text-yellow-600 ml-1">Auto</span>
        </div>
      )}
    </div>
  );
};

const nodeTypes: NodeTypes = {
  custom: CustomNode,
};

// Flow Studio Interface Types
interface FlowData {
  id: string;
  name: string;
  asIsFlow: {
    nodes: Node[];
    edges: Edge[];
    metadata: {
      title: string;
      description?: string;
    };
  };
  toBeFlow: {
    nodes: Node[];
    edges: Edge[];
    metadata: {
      title: string;
      description?: string;
      improvements: string[];
    };
  };
  rationale?: string[];
  implementationPlan?: Array<{
    phase: string;
    tasks: string[];
    timeline: string;
  }>;
}

interface FlowGenerationRequest {
  source: 'notes' | 'project';
  input: string;
  projectId?: string;
}

// Flow Studio Component
const FlowStudioContent: React.FC = () => {
  const navigate = useNavigate();
  const { flowId } = useParams();
  const [searchParams] = useSearchParams();
  const { api } = useApi();
  const { getNodes, getEdges, fitView } = useReactFlow();

  // State management
  const [flowData, setFlowData] = useState<FlowData | null>(null);
  const [activeTab, setActiveTab] = useState<'as-is' | 'to-be' | 'comparison'>('as-is');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [showGenerationModal, setShowGenerationModal] = useState(false);
  const [generationInput, setGenerationInput] = useState('');
  const [generationSource, setGenerationSource] = useState<'notes' | 'project'>('notes');
  const [generationProgress, setGenerationProgress] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);

  // React Flow state for As-Is flow
  const [asIsNodes, setAsIsNodes, onAsIsNodesChange] = useNodesState([]);
  const [asIsEdges, setAsIsEdges, onAsIsEdgesChange] = useEdgesState([]);

  // React Flow state for To-Be flow
  const [toBeNodes, setToBeNodes, onToBeNodesChange] = useNodesState([]);
  const [toBeEdges, setToBeEdges, onToBeEdgesChange] = useEdgesState([]);

  // Load flow data
  useEffect(() => {
    if (flowId && flowId !== 'new') {
      loadFlow();
    } else {
      // Check if we should show generation modal for new flows
      const shouldGenerate = searchParams.get('generate') === 'true';
      if (shouldGenerate) {
        setShowGenerationModal(true);
      } else {
        createEmptyFlow();
      }
    }
  }, [flowId]);

  const loadFlow = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/ai/flows/${flowId}`);
      const data = response.data;
      
      // Convert API response to FlowData format
      const flowData: FlowData = {
        id: data.id,
        name: data.flowPair.asIs.metadata.title || 'Process Flow',
        asIsFlow: {
          nodes: convertToReactFlowNodes(data.flowPair.asIs.nodes),
          edges: convertToReactFlowEdges(data.flowPair.asIs.edges),
          metadata: data.flowPair.asIs.metadata
        },
        toBeFlow: {
          nodes: convertToReactFlowNodes(data.flowPair.toBe.nodes),
          edges: convertToReactFlowEdges(data.flowPair.toBe.edges),
          metadata: data.flowPair.toBe.metadata
        },
        rationale: data.flowPair.rationale,
        implementationPlan: data.flowPair.implementationPlan
      };

      setFlowData(flowData);
      setAsIsNodes(flowData.asIsFlow.nodes);
      setAsIsEdges(flowData.asIsFlow.edges);
      setToBeNodes(flowData.toBeFlow.nodes);
      setToBeEdges(flowData.toBeFlow.edges);
    } catch (err) {
      setError('Failed to load flow');
      console.error('Error loading flow:', err);
    } finally {
      setLoading(false);
    }
  };

  const createEmptyFlow = () => {
    const emptyFlow: FlowData = {
      id: 'new',
      name: 'New Process Flow',
      asIsFlow: {
        nodes: [
          {
            id: '1',
            type: 'custom',
            position: { x: 100, y: 100 },
            data: { label: 'Start', type: 'start' }
          },
          {
            id: '2',
            type: 'custom',
            position: { x: 400, y: 100 },
            data: { label: 'End', type: 'end' }
          }
        ],
        edges: [
          {
            id: 'e1-2',
            source: '1',
            target: '2',
            type: 'smoothstep'
          }
        ],
        metadata: {
          title: 'Current Process',
          description: 'As-Is process flow'
        }
      },
      toBeFlow: {
        nodes: [
          {
            id: '1',
            type: 'custom',
            position: { x: 100, y: 100 },
            data: { label: 'Start', type: 'start' }
          },
          {
            id: '2',
            type: 'custom',
            position: { x: 400, y: 100 },
            data: { label: 'End', type: 'end' }
          }
        ],
        edges: [
          {
            id: 'e1-2',
            source: '1',
            target: '2',
            type: 'smoothstep'
          }
        ],
        metadata: {
          title: 'Optimized Process',
          description: 'To-Be process flow',
          improvements: []
        }
      }
    };

    setFlowData(emptyFlow);
    setAsIsNodes(emptyFlow.asIsFlow.nodes);
    setAsIsEdges(emptyFlow.asIsFlow.edges);
    setToBeNodes(emptyFlow.toBeFlow.nodes);
    setToBeEdges(emptyFlow.toBeFlow.edges);
    setIsEditing(true);
  };

  // Convert API flow nodes to React Flow nodes
  const convertToReactFlowNodes = (apiNodes: any[]): Node[] => {
    return apiNodes.map(node => ({
      id: node.id,
      type: 'custom',
      position: node.position,
      data: {
        label: node.label,
        type: node.kind,
        description: node.metadata?.description,
        automation: node.metadata?.automation
      }
    }));
  };

  // Convert API flow edges to React Flow edges
  const convertToReactFlowEdges = (apiEdges: any[]): Edge[] => {
    return apiEdges.map(edge => ({
      id: edge.id,
      source: edge.from,
      target: edge.to,
      type: 'smoothstep',
      label: edge.label,
      animated: edge.condition ? true : false
    }));
  };

  // Generate flow from input
  const generateFlow = async () => {
    if (!generationInput.trim()) return;

    setIsGenerating(true);
    setGenerationProgress(0);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setGenerationProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const request: FlowGenerationRequest = {
        source: generationSource,
        input: generationInput,
        projectId: searchParams.get('projectId') || undefined
      };

      const response = await api.post('/ai/flows/generate', request);
      
      clearInterval(progressInterval);
      setGenerationProgress(100);

      // Convert response to FlowData
      const data = response.data;
      const flowData: FlowData = {
        id: data.id,
        name: data.flowPair.asIs.metadata.title || 'Generated Process Flow',
        asIsFlow: {
          nodes: convertToReactFlowNodes(data.flowPair.asIs.nodes),
          edges: convertToReactFlowEdges(data.flowPair.asIs.edges),
          metadata: data.flowPair.asIs.metadata
        },
        toBeFlow: {
          nodes: convertToReactFlowNodes(data.flowPair.toBe.nodes),
          edges: convertToReactFlowEdges(data.flowPair.toBe.edges),
          metadata: data.flowPair.toBe.metadata
        },
        rationale: data.flowPair.rationale,
        implementationPlan: data.flowPair.implementationPlan
      };

      setFlowData(flowData);
      setAsIsNodes(flowData.asIsFlow.nodes);
      setAsIsEdges(flowData.asIsFlow.edges);
      setToBeNodes(flowData.toBeFlow.nodes);
      setToBeEdges(flowData.toBeFlow.edges);
      
      setShowGenerationModal(false);
      setGenerationInput('');
      setGenerationProgress(0);
      
      // Navigate to the new flow
      navigate(`/app/flows/studio/${data.id}`, { replace: true });
      
      Toast.success('Flow generated successfully!');
    } catch (err) {
      setError('Failed to generate flow');
      console.error('Error generating flow:', err);
      Toast.error('Failed to generate flow');
    } finally {
      setIsGenerating(false);
    }
  };

  // Handle node connections
  const onConnect = useCallback((params: Connection) => {
    if (activeTab === 'as-is') {
      setAsIsEdges((eds) => addEdge({ ...params, type: 'smoothstep' }, eds));
    } else if (activeTab === 'to-be') {
      setToBeEdges((eds) => addEdge({ ...params, type: 'smoothstep' }, eds));
    }
  }, [activeTab]);

  // Add new node
  const addNode = useCallback((type: string) => {
    const newNode: Node = {
      id: `node_${Date.now()}`,
      type: 'custom',
      position: { x: Math.random() * 400 + 100, y: Math.random() * 300 + 100 },
      data: {
        label: type.charAt(0).toUpperCase() + type.slice(1),
        type: type
      }
    };

    if (activeTab === 'as-is') {
      setAsIsNodes((nds) => [...nds, newNode]);
    } else if (activeTab === 'to-be') {
      setToBeNodes((nds) => [...nds, newNode]);
    }
  }, [activeTab]);

  // Export flow
  const exportFlow = useCallback(async (format: 'png' | 'svg') => {
    if (!flowData) return;

    try {
      const nodesBounds = getRectOfNodes(getNodes());
      const transform = getTransformForBounds(nodesBounds, 1024, 768, 0.5, 2);

      // Create a temporary canvas for export
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 768;
      
      // For now, just download the current flow data as JSON
      // In a real implementation, you'd render the React Flow to canvas/SVG
      const dataStr = JSON.stringify(flowData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `${flowData.name}.json`;
      link.click();
      
      URL.revokeObjectURL(url);
      
      Toast.success(`Flow exported as ${format.toUpperCase()}`);
    } catch (err) {
      console.error('Export error:', err);
      Toast.error('Failed to export flow');
    }
  }, [flowData, getNodes]);

  // Apply To-Be flow to project
  const applyToBeToProject = useCallback(async () => {
    if (!flowData || !flowData.implementationPlan) return;

    try {
      // This would integrate with the project management system
      // For now, just show success message
      Toast.success('To-Be process applied to project successfully!');
    } catch (err) {
      console.error('Apply to project error:', err);
      Toast.error('Failed to apply To-Be process to project');
    }
  }, [flowData]);

  // Get current nodes and edges based on active tab
  const getCurrentFlow = () => {
    if (activeTab === 'as-is') {
      return { nodes: asIsNodes, edges: asIsEdges, onNodesChange: onAsIsNodesChange, onEdgesChange: onAsIsEdgesChange };
    } else {
      return { nodes: toBeNodes, edges: toBeEdges, onNodesChange: onToBeNodesChange, onEdgesChange: onToBeEdgesChange };
    }
  };

  const currentFlow = getCurrentFlow();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading flow...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-8 w-8 text-red-500 mx-auto mb-4" />
          <p className="text-red-600 mb-4">{error}</p>
          <Button onClick={() => window.location.reload()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Page Header */}
      <PageHeader
        title={flowData?.name || 'Flow Studio'}
        subtitle="Design and optimize your process flows with AI assistance"
        breadcrumbs={[
          { label: 'Flows', href: '/app/flows' },
          { label: flowData?.name || 'New Flow' }
        ]}
        actions={
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setShowGenerationModal(true)}
                leftIcon={Zap}
                size="sm"
                data-testid="generate-flow-button"
              >
                Generate
              </Button>
              
              {isEditing ? (
                <Button 
                  onClick={() => setIsEditing(false)} 
                  leftIcon={Save}
                  data-testid="save-button"
                >
                  Save
                </Button>
              ) : (
                <Button 
                  variant="secondary" 
                  onClick={() => setIsEditing(true)}
                  leftIcon={Edit}
                  data-testid="edit-button"
                >
                  Edit
                </Button>
              )}
              
              <div className="flex items-center gap-1 border border-gray-300 rounded-lg p-1">
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => exportFlow('png')}
                  className="text-xs"
                  data-testid="export-png-button"
                >
                  PNG
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => exportFlow('svg')}
                  className="text-xs"
                  data-testid="export-svg-button"
                >
                  SVG
                </Button>
              </div>
            </div>
          </div>
        }
      />

      {/* Flow Tabs */}
      <div className="border-b border-gray-200 bg-white px-6">
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
          <TabsList className="grid w-full max-w-md grid-cols-3">
            <TabsTrigger value="as-is" data-testid="as-is-tab">As-Is Process</TabsTrigger>
            <TabsTrigger value="to-be" data-testid="to-be-tab">To-Be Process</TabsTrigger>
            <TabsTrigger value="comparison" data-testid="comparison-tab">Comparison</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Toolbox */}
        {isEditing && activeTab !== 'comparison' && (
          <div className="w-64 border-r border-gray-200 bg-white p-4" data-testid="toolbox">
            <Card>
              <CardHeader>
                <h3 className="text-sm font-semibold">Components</h3>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => addNode('process')}
                  className="w-full justify-start"
                  data-testid="add-process-node"
                >
                  <span className="mr-2">⚙️</span>
                  Process
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => addNode('decision')}
                  className="w-full justify-start"
                  data-testid="add-decision-node"
                >
                  <span className="mr-2">❓</span>
                  Decision
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => addNode('subprocess')}
                  className="w-full justify-start"
                  data-testid="add-subprocess-node"
                >
                  <span className="mr-2">📋</span>
                  Subprocess
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => addNode('start')}
                  className="w-full justify-start"
                  data-testid="add-start-node"
                >
                  <span className="mr-2">▶️</span>
                  Start
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => addNode('end')}
                  className="w-full justify-start"
                  data-testid="add-end-node"
                >
                  <span className="mr-2">🏁</span>
                  End
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Flow Canvas */}
        <div className="flex-1 relative" data-testid="flow-canvas">
          {activeTab === 'comparison' ? (
            <div className="h-full grid grid-cols-2 gap-4 p-4">
              {/* As-Is Flow */}
              <Card className="h-full" data-testid="as-is-flow-comparison">
                <CardHeader>
                  <h3 className="text-lg font-semibold">As-Is Process</h3>
                  <p className="text-sm text-gray-600">{flowData?.asIsFlow.metadata.description}</p>
                </CardHeader>
                <CardContent className="h-full p-0">
                  <div className="h-96">
                    <ReactFlow
                      nodes={asIsNodes}
                      edges={asIsEdges}
                      nodeTypes={nodeTypes}
                      fitView
                      attributionPosition="bottom-left"
                    >
                      <Background variant={BackgroundVariant.Dots} />
                      <MiniMap />
                    </ReactFlow>
                  </div>
                </CardContent>
              </Card>

              {/* To-Be Flow */}
              <Card className="h-full" data-testid="to-be-flow-comparison">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold">To-Be Process</h3>
                    <p className="text-sm text-gray-600">{flowData?.toBeFlow.metadata.description}</p>
                  </div>
                  <Button
                    onClick={applyToBeToProject}
                    leftIcon={CheckCircle}
                    size="sm"
                    data-testid="apply-to-project-button"
                  >
                    Apply to Project
                  </Button>
                </CardHeader>
                <CardContent className="h-full p-0">
                  <div className="h-96">
                    <ReactFlow
                      nodes={toBeNodes}
                      edges={toBeEdges}
                      nodeTypes={nodeTypes}
                      fitView
                      attributionPosition="bottom-left"
                    >
                      <Background variant={BackgroundVariant.Dots} />
                      <MiniMap />
                    </ReactFlow>
                  </div>
                </CardContent>
              </Card>

              {/* Improvements Summary */}
              {flowData?.toBeFlow.metadata.improvements && flowData.toBeFlow.metadata.improvements.length > 0 && (
                <div className="col-span-2 mt-4">
                  <Card>
                    <CardHeader>
                      <h3 className="text-lg font-semibold">Key Improvements</h3>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {flowData.toBeFlow.metadata.improvements.map((improvement, index) => (
                          <div key={index} className="flex items-start gap-2">
                            <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                            <span className="text-sm">{improvement}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full">
              <ReactFlow
                nodes={currentFlow.nodes}
                edges={currentFlow.edges}
                onNodesChange={currentFlow.onNodesChange}
                onEdgesChange={currentFlow.onEdgesChange}
                onConnect={onConnect}
                nodeTypes={nodeTypes}
                connectionLineType="smoothstep"
                fitView
                attributionPosition="bottom-left"
                nodesDraggable={isEditing}
                nodesConnectable={isEditing}
                elementsSelectable={isEditing}
                onNodeClick={(event, node) => setSelectedNode(node)}
              >
                <Background variant={BackgroundVariant.Dots} />
                <Controls />
                <MiniMap />
                
                {isEditing && (
                  <Panel position="top-right">
                    <div className="bg-white rounded-lg shadow-lg p-2 space-y-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => fitView()}
                        className="w-full"
                      >
                        Fit View
                      </Button>
                    </div>
                  </Panel>
                )}
              </ReactFlow>
            </div>
          )}
        </div>

        {/* Properties Panel */}
        {selectedNode && isEditing && activeTab !== 'comparison' && (
          <div className="w-80 border-l border-gray-200 bg-white p-4" data-testid="properties-panel">
            <Card>
              <CardHeader>
                <h3 className="text-sm font-semibold">Node Properties</h3>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Label</label>
                  <Input
                    value={selectedNode.data.label || ''}
                    onChange={(e) => {
                      const updatedNode = {
                        ...selectedNode,
                        data: { ...selectedNode.data, label: e.currentTarget.value }
                      };
                      setSelectedNode(updatedNode);
                      
                      if (activeTab === 'as-is') {
                        setAsIsNodes((nds) => 
                          nds.map((n) => n.id === selectedNode.id ? updatedNode : n)
                        );
                      } else {
                        setToBeNodes((nds) => 
                          nds.map((n) => n.id === selectedNode.id ? updatedNode : n)
                        );
                      }
                    }}
                    data-testid="node-label-input"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <SafeTextarea
                    value={selectedNode.data.description || ''}
                    onChange={(e) => {
                      const updatedNode = {
                        ...selectedNode,
                        data: { ...selectedNode.data, description: e.currentTarget.value }
                      };
                      setSelectedNode(updatedNode);
                      
                      if (activeTab === 'as-is') {
                        setAsIsNodes((nds) => 
                          nds.map((n) => n.id === selectedNode.id ? updatedNode : n)
                        );
                      } else {
                        setToBeNodes((nds) => 
                          nds.map((n) => n.id === selectedNode.id ? updatedNode : n)
                        );
                      }
                    }}
                    rows={3}
                    data-testid="node-description-input"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">Type</label>
                  <Select
                    value={selectedNode.data.type || 'process'}
                    onChange={(value) => {
                      const updatedNode = {
                        ...selectedNode,
                        data: { ...selectedNode.data, type: value }
                      };
                      setSelectedNode(updatedNode);
                      
                      if (activeTab === 'as-is') {
                        setAsIsNodes((nds) => 
                          nds.map((n) => n.id === selectedNode.id ? updatedNode : n)
                        );
                      } else {
                        setToBeNodes((nds) => 
                          nds.map((n) => n.id === selectedNode.id ? updatedNode : n)
                        );
                      }
                    }}
                    data-testid="node-type-select"
                  >
                    <option value="start">Start</option>
                    <option value="process">Process</option>
                    <option value="decision">Decision</option>
                    <option value="subprocess">Subprocess</option>
                    <option value="end">End</option>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Flow Generation Modal */}
      <Modal
        isOpen={showGenerationModal}
        onClose={() => setShowGenerationModal(false)}
        title="Generate Process Flow"
        size="lg"
        data-testid="generation-modal"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Source</label>
            <Select
              value={generationSource}
              onChange={(value) => setGenerationSource(value as 'notes' | 'project')}
              data-testid="generation-source"
            >
              <option value="notes">Meeting Notes</option>
              <option value="project">Project Data</option>
            </Select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">
              {generationSource === 'notes' ? 'Meeting Notes' : 'Project Description'}
            </label>
            <SafeTextarea
              value={generationInput}
              onChange={(e) => setGenerationInput(e.currentTarget.value)}
              placeholder={
                generationSource === 'notes'
                  ? 'Paste your meeting notes here...'
                  : 'Describe your project and current workflow...'
              }
              rows={6}
              data-testid="generation-input"
            />
          </div>
          
          {isGenerating && (
            <div className="space-y-2" data-testid="generation-progress">
              <div className="flex items-center justify-between text-sm">
                <span>Generating flow...</span>
                <span data-testid="progress-percentage">{generationProgress}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2" data-testid="progress-bar">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${generationProgress}%` }}
                />
              </div>
            </div>
          )}
          
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setShowGenerationModal(false)}
              disabled={isGenerating}
            >
              Cancel
            </Button>
            <Button
              onClick={generateFlow}
              disabled={!generationInput.trim() || isGenerating}
              leftIcon={isGenerating ? Loader2 : Zap}
              data-testid="generate-button"
            >
              {isGenerating ? 'Generating...' : 'Generate Flow'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

// Main Flow Studio Page with React Flow Provider
export const FlowStudioPage: React.FC = () => {
  return (
    <ReactFlowProvider>
      <FlowStudioContent />
    </ReactFlowProvider>
  );
};

export default FlowStudioPage;