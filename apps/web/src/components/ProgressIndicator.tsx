import React, { useState, useEffect } from 'react';
import { CheckCircle, Clock, AlertCircle, Loader2 } from 'lucide-react';

interface ProgressUpdate {
  id: string;
  operation: string;
  progress: number;
  stage: string;
  message?: string;
  estimatedTimeRemaining?: number;
  startTime: Date;
  lastUpdate: Date;
}

interface ProgressIndicatorProps {
  operationId: string;
  onComplete?: (success: boolean) => void;
  onError?: (error: string) => void;
  showDetails?: boolean;
  className?: string;
}

export function ProgressIndicator({
  operationId,
  onComplete,
  onError,
  showDetails = true,
  className = ''
}: ProgressIndicatorProps) {
  const [progress, setProgress] = useState<ProgressUpdate | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!operationId) return;

    let eventSource: EventSource | null = null;
    let pollInterval: NodeJS.Timeout | null = null;

    const connectToStream = () => {
      try {
        eventSource = new EventSource(`/api/performance/progress/${operationId}/stream`);
        
        eventSource.onopen = () => {
          setIsConnected(true);
          setError(null);
        };

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            setProgress(data);

            if (data.progress === 100) {
              const success = data.stage === 'completed';
              onComplete?.(success);
              
              if (!success && data.message) {
                onError?.(data.message);
              }
            }
          } catch (err) {
            console.error('Failed to parse progress data:', err);
          }
        };

        eventSource.onerror = () => {
          setIsConnected(false);
          eventSource?.close();
          
          // Fallback to polling
          startPolling();
        };

      } catch (err) {
        console.error('Failed to connect to progress stream:', err);
        startPolling();
      }
    };

    const startPolling = () => {
      if (pollInterval) return;
      
      pollInterval = setInterval(async () => {
        try {
          const response = await fetch(`/api/performance/progress/${operationId}`);
          if (response.ok) {
            const data = await response.json();
            setProgress(data.data.progress);
            setError(null);

            if (data.data.progress?.progress === 100) {
              const success = data.data.progress.stage === 'completed';
              onComplete?.(success);
              
              if (!success && data.data.progress.message) {
                onError?.(data.data.progress.message);
              }
            }
          } else if (response.status === 404) {
            // Operation not found, might be completed
            clearInterval(pollInterval!);
            pollInterval = null;
          }
        } catch (err) {
          setError('Failed to fetch progress');
          console.error('Progress polling error:', err);
        }
      }, 2000);
    };

    // Try SSE first, fallback to polling
    if (typeof EventSource !== 'undefined') {
      connectToStream();
    } else {
      startPolling();
    }

    return () => {
      eventSource?.close();
      if (pollInterval) {
        clearInterval(pollInterval);
      }
    };
  }, [operationId, onComplete, onError]);

  const formatTimeRemaining = (ms: number) => {
    if (ms < 1000) return 'Less than a second';
    if (ms < 60000) return `${Math.round(ms / 1000)} seconds`;
    return `${Math.round(ms / 60000)} minutes`;
  };

  const getStageIcon = (stage: string, progress: number) => {
    if (stage === 'completed') {
      return <CheckCircle className="h-4 w-4 text-green-600" />;
    }
    if (stage === 'failed') {
      return <AlertCircle className="h-4 w-4 text-red-600" />;
    }
    if (progress > 0) {
      return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
    }
    return <Clock className="h-4 w-4 text-gray-400" />;
  };

  const getProgressColor = (progress: number, stage: string) => {
    if (stage === 'failed') return 'bg-red-600';
    if (stage === 'completed') return 'bg-green-600';
    if (progress > 75) return 'bg-blue-600';
    if (progress > 50) return 'bg-blue-500';
    if (progress > 25) return 'bg-blue-400';
    return 'bg-blue-300';
  };

  if (error && !progress) {
    return (
      <div className={`p-4 bg-red-50 border border-red-200 rounded-lg ${className}`}>
        <div className="flex items-center text-red-600">
          <AlertCircle className="h-4 w-4 mr-2" />
          <span className="text-sm">{error}</span>
        </div>
      </div>
    );
  }

  if (!progress) {
    return (
      <div className={`p-4 bg-gray-50 border border-gray-200 rounded-lg ${className}`}>
        <div className="flex items-center text-gray-600">
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          <span className="text-sm">Initializing...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`p-4 bg-white border border-gray-200 rounded-lg ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center">
          {getStageIcon(progress.stage, progress.progress)}
          <span className="ml-2 font-medium text-gray-900 capitalize">
            {progress.operation.replace('_', ' ')}
          </span>
        </div>
        <div className="flex items-center text-sm text-gray-500">
          {!isConnected && (
            <span className="mr-2 text-orange-500">Polling</span>
          )}
          <span>{progress.progress}%</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className={`h-2 rounded-full transition-all duration-300 ${getProgressColor(progress.progress, progress.stage)}`}
            style={{ width: `${Math.max(0, Math.min(100, progress.progress))}%` }}
          />
        </div>
      </div>

      {/* Details */}
      {showDetails && (
        <div className="space-y-2">
          {progress.message && (
            <p className="text-sm text-gray-600">{progress.message}</p>
          )}
          
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span className="capitalize">
              Stage: {progress.stage.replace('_', ' ')}
            </span>
            
            {progress.estimatedTimeRemaining && progress.estimatedTimeRemaining > 0 && progress.progress < 100 && (
              <span>
                ETA: {formatTimeRemaining(progress.estimatedTimeRemaining)}
              </span>
            )}
          </div>

          {progress.startTime && (
            <div className="text-xs text-gray-500">
              Started: {new Date(progress.startTime).toLocaleTimeString()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Hook for managing multiple progress operations
export function useProgressTracker() {
  const [operations, setOperations] = useState<ProgressUpdate[]>([]);

  useEffect(() => {
    const fetchOperations = async () => {
      try {
        const response = await fetch('/api/performance/operations');
        if (response.ok) {
          const data = await response.json();
          setOperations(data.data.operations);
        }
      } catch (err) {
        console.error('Failed to fetch operations:', err);
      }
    };

    fetchOperations();
    const interval = setInterval(fetchOperations, 5000);
    return () => clearInterval(interval);
  }, []);

  return {
    operations,
    activeCount: operations.filter(op => op.progress < 100).length,
    completedCount: operations.filter(op => op.progress === 100).length
  };
}

export default ProgressIndicator;