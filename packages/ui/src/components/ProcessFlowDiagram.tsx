/**
 * ProcessFlowDiagram Component
 * Interactive visualization with bottleneck identification
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTheme, useThemeStyles } from '../theme';

export interface ProcessNode {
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
  connections: string[]; // IDs of connected nodes
}

export interface ProcessConnection {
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

export interface Bottleneck {
  nodeId: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  reason: string;
  impact: number; // Percentage impact on overall flow
  suggestions: string[];
}

export interface ProcessFlowDiagramProps {
  nodes: ProcessNode[];
  connections: ProcessConnection[];
  bottlenecks?: Bottleneck[];
  showMetrics?: boolean;
  showBottlenecks?: boolean;
  enableEditing?: boolean;
  enableSimulation?: boolean;
  onNodeClick?: (node: ProcessNode) => void;
  onNodeUpdate?: (nodeId: string, updates: Partial<ProcessNode>) => void;
  onConnectionCreate?: (from: string, to: string) => void;
  onConnectionDelete?: (connectionId: string) => void;
  onBottleneckAnalysis?: () => void;
  className?: string;
}

const nodeTypes = {
  start: { shape: 'ellipse', color: '#10B981', icon: '▶️' },
  process: { shape: 'rectangle', color: '#3B82F6', icon: '⚙️' },
  decision: { shape: 'diamond', color: '#F59E0B', icon: '❓' },
  subprocess: { shape: 'rectangle', color: '#8B5CF6', icon: '📋' },
  end: { shape: 'ellipse', color: '#EF4444', icon: '🏁' },
};

const bottleneckColors = {
  low: '#FEF3C7',
  medium: '#FED7AA',
  high: '#FECACA',
  critical: '#FCA5A5',
};

export function ProcessFlowDiagram({
  nodes,
  connections,
  bottlenecks = [],
  showMetrics = true,
  showBottlenecks = true,
  enableEditing = false,
  enableSimulation = false,
  onNodeClick,
  onNodeUpdate,
  onConnectionCreate,
  onConnectionDelete,
  onBottleneckAnalysis,
  className = '',
}: ProcessFlowDiagramProps) {
  const { config } = useTheme();
  const styles = useThemeStyles();

  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [selectedConnection, setSelectedConnection] = useState<string | null>(null);
  const [draggedNode, setDraggedNode] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isConnecting, setIsConnecting] = useState<string | null>(null);
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });

  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Calculate bottleneck severity for a node
  const getNodeBottleneck = useCallback((nodeId: string): Bottleneck | undefined => {
    return bottlenecks.find(b => b.nodeId === nodeId);
  }, [bottlenecks]);

  // Calculate connection path
  const calculateConnectionPath = useCallback((from: ProcessNode, to: ProcessNode): string => {
    const startX = from.position.x + 60; // Node width/2
    const startY = from.position.y + 30; // Node height/2
    const endX = to.position.x + 60;
    const endY = to.position.y + 30;

    // Calculate control points for curved path
    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2;
    
    // Add curve based on distance
    const distance = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
    const curveOffset = Math.min(distance * 0.3, 50);
    
    const controlX1 = startX + (endX - startX) * 0.3;
    const controlY1 = startY - curveOffset;
    const controlX2 = startX + (endX - startX) * 0.7;
    const controlY2 = endY - curveOffset;

    return `M ${startX} ${startY} C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${endX} ${endY}`;
  }, []);

  // Handle node drag
  const handleNodeDrag = useCallback((nodeId: string, event: React.MouseEvent) => {
    if (!enableEditing) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = (event.clientX - rect.left - panOffset.x) / zoomLevel;
    const y = (event.clientY - rect.top - panOffset.y) / zoomLevel;

    setDraggedNode(nodeId);
    setDragOffset({ x, y });
  }, [enableEditing, panOffset, zoomLevel]);

  const handleMouseMove = useCallback((event: React.MouseEvent) => {
    if (!draggedNode || !enableEditing) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = (event.clientX - rect.left - panOffset.x) / zoomLevel - dragOffset.x;
    const y = (event.clientY - rect.top - panOffset.y) / zoomLevel - dragOffset.y;

    onNodeUpdate?.(draggedNode, {
      position: { x: Math.max(0, x), y: Math.max(0, y) }
    });
  }, [draggedNode, enableEditing, panOffset, zoomLevel, dragOffset, onNodeUpdate]);

  const handleMouseUp = useCallback(() => {
    setDraggedNode(null);
    setDragOffset({ x: 0, y: 0 });
  }, []);

  // Handle zoom
  const handleWheel = useCallback((event: React.WheelEvent) => {
    event.preventDefault();
    const delta = event.deltaY > 0 ? 0.9 : 1.1;
    setZoomLevel(prev => Math.max(0.1, Math.min(3, prev * delta)));
  }, []);

  // Simulation logic
  const runSimulation = useCallback(() => {
    if (!enableSimulation) return;

    setSimulationRunning(true);
    
    // Simulate process flow with delays
    const simulateFlow = async () => {
      const startNodes = nodes.filter(n => n.type === 'start');
      
      for (const startNode of startNodes) {
        let currentNodeId = startNode.id;
        const visited = new Set<string>();
        
        while (currentNodeId && !visited.has(currentNodeId)) {
          visited.add(currentNodeId);
          const currentNode = nodes.find(n => n.id === currentNodeId);
          
          if (!currentNode) break;
          
          // Update node status to active
          onNodeUpdate?.(currentNodeId, {
            data: { ...currentNode.data, status: 'active' }
          });
          
          // Wait based on estimated time
          await new Promise(resolve => 
            setTimeout(resolve, (currentNode.data.estimatedTime || 1) * 100)
          );
          
          // Update node status to completed
          onNodeUpdate?.(currentNodeId, {
            data: { ...currentNode.data, status: 'completed' }
          });
          
          // Move to next node
          const nextConnection = connections.find(c => c.from === currentNodeId);
          currentNodeId = nextConnection?.to || '';
          
          if (nodes.find(n => n.id === currentNodeId)?.type === 'end') {
            onNodeUpdate?.(currentNodeId, {
              data: { ...nodes.find(n => n.id === currentNodeId)!.data, status: 'completed' }
            });
            break;
          }
        }
      }
    };
    
    simulateFlow().finally(() => setSimulationRunning(false));
  }, [enableSimulation, nodes, connections, onNodeUpdate]);

  // Render node
  const renderNode = (node: ProcessNode) => {
    const nodeType = nodeTypes[node.type];
    const bottleneck = getNodeBottleneck(node.id);
    const isSelected = selectedNode === node.id;
    const isDragged = draggedNode === node.id;

    const nodeColor = bottleneck && showBottlenecks 
      ? bottleneckColors[bottleneck.severity]
      : nodeType.color;

    const statusColor = {
      pending: '#9CA3AF',
      active: '#3B82F6',
      completed: '#10B981',
      blocked: '#EF4444',
    }[node.data.status];

    return (
      <g
        key={node.id}
        transform={`translate(${node.position.x}, ${node.position.y})`}
        className={`cursor-pointer transition-all duration-200 ${isDragged ? 'opacity-75' : ''}`}
        onClick={() => {
          setSelectedNode(node.id);
          onNodeClick?.(node);
        }}
        onMouseDown={(e) => handleNodeDrag(node.id, e)}
      >
        {/* Node Shape */}
        {node.type === 'decision' ? (
          <polygon
            points="60,0 120,30 60,60 0,30"
            fill={nodeColor}
            stroke={isSelected ? styles.primaryColor : '#E5E7EB'}
            strokeWidth={isSelected ? 3 : 1}
            className="transition-all duration-200"
          />
        ) : (
          <rect
            width="120"
            height="60"
            rx={node.type === 'start' || node.type === 'end' ? 30 : 8}
            fill={nodeColor}
            stroke={isSelected ? styles.primaryColor : '#E5E7EB'}
            strokeWidth={isSelected ? 3 : 1}
            className="transition-all duration-200"
          />
        )}

        {/* Status Indicator */}
        <circle
          cx="110"
          cy="10"
          r="6"
          fill={statusColor}
          stroke="white"
          strokeWidth="2"
        />

        {/* Node Icon */}
        <text
          x="15"
          y="35"
          fontSize="16"
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {nodeType.icon}
        </text>

        {/* Node Title */}
        <text
          x="60"
          y="25"
          fontSize="12"
          fontWeight="600"
          textAnchor="middle"
          fill="#374151"
          className="pointer-events-none"
        >
          {node.title.length > 15 ? `${node.title.substring(0, 15)}...` : node.title}
        </text>

        {/* Metrics */}
        {showMetrics && node.data.metrics && (
          <text
            x="60"
            y="45"
            fontSize="10"
            textAnchor="middle"
            fill="#6B7280"
            className="pointer-events-none"
          >
            {node.data.metrics.efficiency.toFixed(0)}% eff
          </text>
        )}

        {/* Bottleneck Warning */}
        {bottleneck && showBottlenecks && (
          <g>
            <circle
              cx="10"
              cy="10"
              r="8"
              fill="#EF4444"
              className="animate-pulse"
            />
            <text
              x="10"
              y="14"
              fontSize="10"
              fontWeight="bold"
              textAnchor="middle"
              fill="white"
            >
              !
            </text>
          </g>
        )}

        {/* Connection Points */}
        {enableEditing && (
          <>
            <circle
              cx="120"
              cy="30"
              r="4"
              fill="#3B82F6"
              className="opacity-0 hover:opacity-100 cursor-crosshair"
              onClick={(e) => {
                e.stopPropagation();
                setIsConnecting(isConnecting === node.id ? null : node.id);
              }}
            />
            <circle
              cx="0"
              cy="30"
              r="4"
              fill="#10B981"
              className="opacity-0 hover:opacity-100"
            />
          </>
        )}
      </g>
    );
  };

  // Render connection
  const renderConnection = (connection: ProcessConnection) => {
    const fromNode = nodes.find(n => n.id === connection.from);
    const toNode = nodes.find(n => n.id === connection.to);
    
    if (!fromNode || !toNode) return null;

    const path = calculateConnectionPath(fromNode, toNode);
    const isSelected = selectedConnection === connection.id;

    const connectionColor = connection.type === 'conditional' ? '#F59E0B' :
                           connection.type === 'loop' ? '#8B5CF6' : '#6B7280';

    return (
      <g key={connection.id}>
        {/* Connection Path */}
        <path
          d={path}
          fill="none"
          stroke={isSelected ? styles.primaryColor : connectionColor}
          strokeWidth={isSelected ? 3 : 2}
          markerEnd="url(#arrowhead)"
          className="cursor-pointer transition-all duration-200"
          onClick={() => setSelectedConnection(connection.id)}
        />

        {/* Connection Label */}
        {connection.label && (
          <text
            x={(fromNode.position.x + toNode.position.x) / 2 + 60}
            y={(fromNode.position.y + toNode.position.y) / 2 + 30}
            fontSize="10"
            textAnchor="middle"
            fill="#374151"
            className="pointer-events-none bg-white px-1 rounded"
          >
            {connection.label}
          </text>
        )}

        {/* Flow Metrics */}
        {showMetrics && connection.metrics && (
          <text
            x={(fromNode.position.x + toNode.position.x) / 2 + 60}
            y={(fromNode.position.y + toNode.position.y) / 2 + 45}
            fontSize="8"
            textAnchor="middle"
            fill="#6B7280"
            className="pointer-events-none"
          >
            {connection.metrics.flowRate}/hr
          </text>
        )}

        {/* Delete Button */}
        {enableEditing && isSelected && (
          <circle
            cx={(fromNode.position.x + toNode.position.x) / 2 + 60}
            cy={(fromNode.position.y + toNode.position.y) / 2 + 15}
            r="8"
            fill="#EF4444"
            className="cursor-pointer"
            onClick={() => onConnectionDelete?.(connection.id)}
          />
        )}
      </g>
    );
  };

  return (
    <div className={`h-full flex flex-col ${className}`}>
      {/* Toolbar */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-white">
        <div className="flex items-center space-x-4">
          <h2 className="text-lg font-semibold text-gray-900">Process Flow</h2>
          
          {showBottlenecks && bottlenecks.length > 0 && (
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
              <span className="text-sm text-red-600">
                {bottlenecks.length} bottleneck{bottlenecks.length !== 1 ? 's' : ''} detected
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2">
          {/* Zoom Controls */}
          <div className="flex items-center space-x-1 border border-gray-300 rounded">
            <button
              onClick={() => setZoomLevel(prev => Math.max(0.1, prev * 0.9))}
              className="p-1 hover:bg-gray-100"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z" clipRule="evenodd"/>
              </svg>
            </button>
            <span className="px-2 text-sm text-gray-600">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel(prev => Math.min(3, prev * 1.1))}
              className="p-1 hover:bg-gray-100"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd"/>
              </svg>
            </button>
          </div>

          {/* View Options */}
          <div className="flex items-center space-x-2">
            <label className="flex items-center space-x-1">
              <input
                type="checkbox"
                checked={showMetrics}
                onChange={(e) => {/* Handle metrics toggle */}}
                className="rounded"
              />
              <span className="text-sm text-gray-600">Metrics</span>
            </label>
            
            <label className="flex items-center space-x-1">
              <input
                type="checkbox"
                checked={showBottlenecks}
                onChange={(e) => {/* Handle bottlenecks toggle */}}
                className="rounded"
              />
              <span className="text-sm text-gray-600">Bottlenecks</span>
            </label>
          </div>

          {/* Actions */}
          {enableSimulation && (
            <button
              onClick={runSimulation}
              disabled={simulationRunning}
              className="btn-primary text-sm"
            >
              {simulationRunning ? 'Running...' : 'Simulate'}
            </button>
          )}

          {onBottleneckAnalysis && (
            <button
              onClick={onBottleneckAnalysis}
              className="btn-secondary text-sm"
            >
              Analyze
            </button>
          )}
        </div>
      </div>

      {/* Diagram Container */}
      <div
        ref={containerRef}
        className="flex-1 overflow-hidden bg-gray-50 relative"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
      >
        <svg
          ref={svgRef}
          className="w-full h-full"
          style={{
            transform: `scale(${zoomLevel}) translate(${panOffset.x}px, ${panOffset.y}px)`,
            transformOrigin: '0 0',
          }}
        >
          {/* Definitions */}
          <defs>
            <marker
              id="arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon
                points="0 0, 10 3.5, 0 7"
                fill="#6B7280"
              />
            </marker>
          </defs>

          {/* Grid Pattern */}
          <defs>
            <pattern
              id="grid"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="#E5E7EB"
                strokeWidth="1"
                opacity="0.5"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />

          {/* Connections */}
          {connections.map(renderConnection)}

          {/* Nodes */}
          {nodes.map(renderNode)}
        </svg>

        {/* Node Details Panel */}
        {selectedNode && (
          <div className="absolute top-4 right-4 w-80 bg-white rounded-lg shadow-lg border border-gray-200 p-4">
            {(() => {
              const node = nodes.find(n => n.id === selectedNode);
              const bottleneck = getNodeBottleneck(selectedNode);
              
              if (!node) return null;

              return (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-gray-900">{node.title}</h3>
                    <button
                      onClick={() => setSelectedNode(null)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
                      </svg>
                    </button>
                  </div>

                  {node.data.description && (
                    <p className="text-sm text-gray-600 mb-3">{node.data.description}</p>
                  )}

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Status:</span>
                      <span className={`font-medium ${
                        node.data.status === 'completed' ? 'text-green-600' :
                        node.data.status === 'active' ? 'text-blue-600' :
                        node.data.status === 'blocked' ? 'text-red-600' :
                        'text-gray-600'
                      }`}>
                        {node.data.status.charAt(0).toUpperCase() + node.data.status.slice(1)}
                      </span>
                    </div>

                    {node.data.assignee && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Assignee:</span>
                        <span className="font-medium">{node.data.assignee}</span>
                      </div>
                    )}

                    {node.data.estimatedTime && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Est. Time:</span>
                        <span className="font-medium">{node.data.estimatedTime}h</span>
                      </div>
                    )}

                    {node.data.actualTime && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Actual Time:</span>
                        <span className="font-medium">{node.data.actualTime}h</span>
                      </div>
                    )}
                  </div>

                  {node.data.metrics && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <h4 className="font-medium text-gray-900 mb-2">Metrics</h4>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-gray-600">Throughput:</span>
                          <div className="font-medium">{node.data.metrics.throughput}/hr</div>
                        </div>
                        <div>
                          <span className="text-gray-600">Cycle Time:</span>
                          <div className="font-medium">{node.data.metrics.cycleTime}h</div>
                        </div>
                        <div>
                          <span className="text-gray-600">Wait Time:</span>
                          <div className="font-medium">{node.data.metrics.waitTime}h</div>
                        </div>
                        <div>
                          <span className="text-gray-600">Efficiency:</span>
                          <div className="font-medium">{node.data.metrics.efficiency}%</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {bottleneck && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <div className="flex items-center mb-2">
                        <div className={`w-3 h-3 rounded-full mr-2`} style={{ backgroundColor: bottleneckColors[bottleneck.severity] }} />
                        <h4 className="font-medium text-red-700">Bottleneck Detected</h4>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">{bottleneck.reason}</p>
                      <div className="text-sm">
                        <span className="text-gray-600">Impact: </span>
                        <span className="font-medium text-red-600">{bottleneck.impact}%</span>
                      </div>
                      {bottleneck.suggestions.length > 0 && (
                        <div className="mt-2">
                          <span className="text-sm font-medium text-gray-700">Suggestions:</span>
                          <ul className="text-sm text-gray-600 mt-1 space-y-1">
                            {bottleneck.suggestions.map((suggestion, index) => (
                              <li key={index} className="flex items-start">
                                <span className="text-blue-500 mr-1">•</span>
                                {suggestion}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}

export default ProcessFlowDiagram;