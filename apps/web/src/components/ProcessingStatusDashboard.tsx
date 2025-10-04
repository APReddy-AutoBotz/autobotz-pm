// Processing Status Dashboard
// Real-time UI components for document processing pipeline status

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';

// Types
interface ProcessingStage {
  name: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
  progress: number;
  message: string;
  startTime?: Date;
  endTime?: Date;
  duration?: number;
}

interface ProcessingStatus {
  jobId: string;
  currentStage: string;
  progress: number;
  message: string;
  estimatedTimeRemaining: number;
  stages: ProcessingStage[];
  error?: string;
  startTime: Date;
  logs: ActivityLog[];
}

interface ActivityLog {
  id: string;
  timestamp: Date;
  stage: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  details?: any;
}

interface ProcessingStatusDashboardProps {
  jobId: string;
  onComplete?: (result: any) => void;
  onError?: (error: string) => void;
  onCancel?: () => void;
}

export const ProcessingStatusDashboard: React.FC<ProcessingStatusDashboardProps> = ({
  jobId,
  onComplete,
  onError,
  onCancel
}) => {
  const [status, setStatus] = useState<ProcessingStatus | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // WebSocket connection
  useEffect(() => {
    const connectWebSocket = () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication token not found');
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/processing-status?token=${token}`;
      
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log('WebSocket connected');
        setIsConnected(true);
        setError(null);
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          handleWebSocketMessage(message);
        } catch (err) {
          console.error('Error parsing WebSocket message:', err);
        }
      };

      ws.onerror = (event) => {
        console.error('WebSocket error:', event);
        setError('Connection error occurred');
        setIsConnected(false);
      };

      ws.onclose = () => {
        console.log('WebSocket disconnected');
        setIsConnected(false);
        // Attempt to reconnect after 3 seconds
        setTimeout(connectWebSocket, 3000);
      };

      return ws;
    };

    const ws = connectWebSocket();

    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, [jobId]);

  // Handle WebSocket messages
  const handleWebSocketMessage = useCallback((message: any) => {
    if (message.jobId !== jobId) return;

    switch (message.type) {
      case 'progress':
        updateStatus(message.data);
        break;
      
      case 'completed':
        handleCompletion(message.data);
        break;
      
      case 'error':
        handleError(message.data);
        break;
      
      case 'cancelled':
        handleCancellation();
        break;
    }
  }, [jobId, onComplete, onError]);

  // Update status from progress message
  const updateStatus = (data: any) => {
    setStatus(prev => {
      const newLog: ActivityLog = {
        id: `log_${Date.now()}`,
        timestamp: new Date(),
        stage: data.stage,
        message: data.message,
        type: data.error ? 'error' : 'info'
      };

      const stages = prev?.stages || initializeStages();
      const updatedStages = updateStages(stages, data.stage, data.progress);

      return {
        jobId,
        currentStage: data.stage,
        progress: data.progress,
        message: data.message,
        estimatedTimeRemaining: data.estimatedTimeRemaining,
        stages: updatedStages,
        error: data.error,
        startTime: prev?.startTime || new Date(),
        logs: [...(prev?.logs || []), newLog].slice(-50) // Keep last 50 logs
      };
    });
  };

  // Initialize stages
  const initializeStages = (): ProcessingStage[] => {
    return [
      { name: 'INGEST', status: 'pending', progress: 0, message: 'Waiting to start...' },
      { name: 'SEGMENT', status: 'pending', progress: 0, message: 'Waiting to start...' },
      { name: 'EXTRACT', status: 'pending', progress: 0, message: 'Waiting to start...' },
      { name: 'DRAFT', status: 'pending', progress: 0, message: 'Waiting to start...' },
      { name: 'POLISH', status: 'pending', progress: 0, message: 'Waiting to start...' },
      { name: 'RENDER', status: 'pending', progress: 0, message: 'Waiting to start...' }
    ];
  };

  // Update stages based on current progress
  const updateStages = (stages: ProcessingStage[], currentStage: string, progress: number): ProcessingStage[] => {
    const stageOrder = ['INGEST', 'SEGMENT', 'EXTRACT', 'DRAFT', 'POLISH', 'RENDER'];
    const currentIndex = stageOrder.indexOf(currentStage);

    return stages.map((stage, index) => {
      if (index < currentIndex) {
        return { ...stage, status: 'completed', progress: 100 };
      } else if (index === currentIndex) {
        return { ...stage, status: 'active', progress };
      } else {
        return { ...stage, status: 'pending', progress: 0 };
      }
    });
  };

  // Handle completion
  const handleCompletion = (data: any) => {
    setStatus(prev => prev ? {
      ...prev,
      progress: 100,
      message: 'Processing completed successfully!',
      stages: prev.stages.map(s => ({ ...s, status: 'completed', progress: 100 }))
    } : null);

    if (onComplete) {
      onComplete(data.result);
    }
  };

  // Handle error
  const handleError = (data: any) => {
    const errorMessage = data.error || 'An error occurred during processing';
    setError(errorMessage);
    
    setStatus(prev => prev ? {
      ...prev,
      error: errorMessage,
      stages: prev.stages.map(s => 
        s.name === data.stage ? { ...s, status: 'failed' } : s
      )
    } : null);

    if (onError) {
      onError(errorMessage);
    }
  };

  // Handle cancellation
  const handleCancellation = () => {
    setStatus(prev => prev ? {
      ...prev,
      message: 'Processing cancelled',
      error: 'Job was cancelled by user'
    } : null);
  };

  // Cancel processing
  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this processing job?')) {
      return;
    }

    try {
      const response = await fetch(`/api/meeting-document-generator/processing/${jobId}/cancel`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to cancel job');
      }

      if (onCancel) {
        onCancel();
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  // Retry processing
  const handleRetry = () => {
    window.location.reload();
  };



  if (!status) {
    return (
      <Card className="w-full max-w-4xl mx-auto">
        <CardContent className="p-8">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <span className="ml-4 text-lg">Initializing processing...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Document Processing</h2>
              <p className="text-sm text-gray-600 mt-1">Job ID: {jobId}</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={isConnected ? 'success' : 'danger'}>
                {isConnected ? 'Connected' : 'Disconnected'}
              </Badge>
              {status.progress < 100 && !error && (
                <Button variant="secondary" size="sm" onClick={handleCancel}>
                  Cancel
                </Button>
              )}
              {error && (
                <Button variant="primary" size="sm" onClick={handleRetry}>
                  Retry
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Progress Bar */}
      <ProcessingProgressBar
        progress={status.progress}
        currentStage={status.currentStage}
        estimatedTimeRemaining={status.estimatedTimeRemaining}
        error={error}
      />

      {/* Stage Pipeline */}
      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold">Processing Pipeline</h3>
        </CardHeader>
        <CardContent>
          <StagePipeline stages={status.stages} currentStage={status.currentStage} />
        </CardContent>
      </Card>

      {/* Activity Log */}
      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold">What's Happening</h3>
        </CardHeader>
        <CardContent>
          <ProcessingActivityLog logs={status.logs} />
        </CardContent>
      </Card>

      {/* Error Display */}
      {error && (
        <ProcessingErrorDisplay
          error={error}
          stage={status.currentStage}
          onRetry={handleRetry}
          {...(onCancel && { onCancel })}
        />
      )}
    </div>
  );
};

// Progress Bar Component
interface ProcessingProgressBarProps {
  progress: number;
  currentStage: string;
  estimatedTimeRemaining: number;
  error?: string | null;
}

const ProcessingProgressBar: React.FC<ProcessingProgressBarProps> = ({
  progress,
  currentStage,
  estimatedTimeRemaining,
  error
}) => {
  const formatTime = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-700">
                Current Stage: <span className="text-blue-600">{currentStage}</span>
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {error ? 'Processing failed' : progress === 100 ? 'Completed' : `Estimated time remaining: ${formatTime(estimatedTimeRemaining)}`}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-gray-900">{progress}%</p>
              <p className="text-xs text-gray-500">Complete</p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="relative w-full h-3 bg-gray-200 rounded-full overflow-hidden">
            <div
              className={`absolute top-0 left-0 h-full transition-all duration-500 ease-out ${
                error ? 'bg-red-500' : progress === 100 ? 'bg-green-500' : 'bg-blue-600'
              }`}
              style={{ width: `${progress}%` }}
            >
              {progress > 0 && progress < 100 && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-30 animate-shimmer"></div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// Stage Pipeline Component
interface StagePipelineProps {
  stages: ProcessingStage[];
  currentStage: string;
}

const StagePipeline: React.FC<StagePipelineProps> = ({ stages }) => {
  const getStageIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <svg className="w-6 h-6 text-green-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
        );
      case 'active':
        return (
          <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        );
      case 'failed':
        return (
          <svg className="w-6 h-6 text-red-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
        );
      default:
        return (
          <div className="w-6 h-6 border-4 border-gray-300 rounded-full"></div>
        );
    }
  };

  return (
    <div className="flex items-center justify-between">
      {stages.map((stage, index) => (
        <React.Fragment key={stage.name}>
          <div className="flex flex-col items-center">
            <div className="relative">
              {getStageIcon(stage.status)}
            </div>
            <p className={`mt-2 text-sm font-medium ${
              stage.status === 'active' ? 'text-blue-600' :
              stage.status === 'completed' ? 'text-green-600' :
              stage.status === 'failed' ? 'text-red-600' :
              'text-gray-500'
            }`}>
              {stage.name}
            </p>
            {stage.status === 'active' && (
              <p className="text-xs text-gray-500 mt-1">{stage.progress}%</p>
            )}
          </div>
          {index < stages.length - 1 && stages[index + 1] && (
            <div className={`flex-1 h-1 mx-2 ${
              stages[index + 1]!.status === 'completed' || stages[index + 1]!.status === 'active'
                ? 'bg-blue-600'
                : 'bg-gray-300'
            }`}></div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

// Activity Log Component
interface ProcessingActivityLogProps {
  logs: ActivityLog[];
}

const ProcessingActivityLog: React.FC<ProcessingActivityLogProps> = ({ logs }) => {
  const getLogIcon = (type: string) => {
    switch (type) {
      case 'success':
        return '✓';
      case 'error':
        return '✗';
      case 'warning':
        return '⚠';
      default:
        return 'ℹ';
    }
  };

  const getLogColor = (type: string) => {
    switch (type) {
      case 'success':
        return 'text-green-600';
      case 'error':
        return 'text-red-600';
      case 'warning':
        return 'text-yellow-600';
      default:
        return 'text-blue-600';
    }
  };

  return (
    <div className="max-h-96 overflow-y-auto space-y-2">
      {logs.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-8">No activity logs yet...</p>
      ) : (
        logs.slice().reverse().map((log) => (
          <div key={log.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
            <span className={`text-lg ${getLogColor(log.type)}`}>
              {getLogIcon(log.type)}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-900">{log.stage}</p>
                <p className="text-xs text-gray-500">
                  {log.timestamp.toLocaleTimeString()}
                </p>
              </div>
              <p className="text-sm text-gray-600 mt-1">{log.message}</p>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

// Error Display Component
interface ProcessingErrorDisplayProps {
  error: string;
  stage: string;
  onRetry?: () => void;
  onCancel?: () => void;
}

const ProcessingErrorDisplay: React.FC<ProcessingErrorDisplayProps> = ({
  error,
  stage,
  onRetry,
  onCancel
}) => {
  return (
    <Card className="border-red-200 bg-red-50">
      <CardContent className="p-6">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0">
            <svg className="w-8 h-8 text-red-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-red-900">Processing Failed</h3>
            <p className="text-sm text-red-700 mt-1">
              An error occurred during the <span className="font-medium">{stage}</span> stage
            </p>
            <div className="mt-3 p-3 bg-white rounded border border-red-200">
              <p className="text-sm text-gray-900 font-mono">{error}</p>
            </div>
            <div className="mt-4 flex gap-3">
              {onRetry && (
                <Button variant="primary" size="sm" onClick={onRetry}>
                  Retry Processing
                </Button>
              )}
              {onCancel && (
                <Button variant="secondary" size="sm" onClick={onCancel}>
                  Cancel and Go Back
                </Button>
              )}
            </div>
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded">
              <p className="text-sm text-blue-900 font-medium">Troubleshooting Tips:</p>
              <ul className="mt-2 text-sm text-blue-800 space-y-1 list-disc list-inside">
                <li>Check that all input files are valid and not corrupted</li>
                <li>Ensure your internet connection is stable</li>
                <li>Verify that you have sufficient credits/quota</li>
                <li>Try processing with fewer files or smaller file sizes</li>
              </ul>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ProcessingStatusDashboard;
