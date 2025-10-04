// Tests for Processing Status Dashboard
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { ProcessingStatusDashboard } from '../ProcessingStatusDashboard';

// Mock WebSocket
class MockWebSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;
  onclose: (() => void) | null = null;
  readyState = WebSocket.OPEN;

  constructor(public url: string) {
    setTimeout(() => {
      if (this.onopen) this.onopen();
    }, 0);
  }

  send(data: string) {
    // Mock send
  }

  close() {
    if (this.onclose) this.onclose();
  }

  // Helper to simulate receiving a message
  simulateMessage(data: any) {
    if (this.onmessage) {
      this.onmessage({ data: JSON.stringify(data) });
    }
  }
}

describe('ProcessingStatusDashboard', () => {
  let mockWebSocket: MockWebSocket;

  beforeEach(() => {
    // Mock localStorage
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue('mock-token');
    
    // Mock WebSocket
    mockWebSocket = new MockWebSocket('ws://localhost/ws/processing-status?token=mock-token');
    vi.stubGlobal('WebSocket', vi.fn(() => mockWebSocket));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should render loading state initially', () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);
    
    expect(screen.getByText(/initializing processing/i)).toBeInTheDocument();
  });

  it('should display progress updates', async () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);

    // Wait for WebSocket connection
    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    // Simulate progress message
    mockWebSocket.simulateMessage({
      type: 'progress',
      jobId: 'test-job-123',
      data: {
        stage: 'INGEST',
        progress: 25,
        message: 'Processing files...',
        estimatedTimeRemaining: 120
      }
    });

    await waitFor(() => {
      expect(screen.getByText('INGEST')).toBeInTheDocument();
      expect(screen.getByText('25%')).toBeInTheDocument();
      expect(screen.getByText(/processing files/i)).toBeInTheDocument();
    });
  });

  it('should display all pipeline stages', async () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    mockWebSocket.simulateMessage({
      type: 'progress',
      jobId: 'test-job-123',
      data: {
        stage: 'EXTRACT',
        progress: 50,
        message: 'Extracting requirements...',
        estimatedTimeRemaining: 60
      }
    });

    await waitFor(() => {
      expect(screen.getByText('INGEST')).toBeInTheDocument();
      expect(screen.getByText('SEGMENT')).toBeInTheDocument();
      expect(screen.getByText('EXTRACT')).toBeInTheDocument();
      expect(screen.getByText('DRAFT')).toBeInTheDocument();
      expect(screen.getByText('POLISH')).toBeInTheDocument();
      expect(screen.getByText('RENDER')).toBeInTheDocument();
    });
  });

  it('should display activity logs', async () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    mockWebSocket.simulateMessage({
      type: 'progress',
      jobId: 'test-job-123',
      data: {
        stage: 'INGEST',
        progress: 15,
        message: 'Files uploaded successfully',
        estimatedTimeRemaining: 150
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/files uploaded successfully/i)).toBeInTheDocument();
    });
  });

  it('should handle completion', async () => {
    const onComplete = vi.fn();
    render(<ProcessingStatusDashboard jobId="test-job-123" onComplete={onComplete} />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    mockWebSocket.simulateMessage({
      type: 'completed',
      jobId: 'test-job-123',
      data: {
        result: { documentId: 'doc-123' },
        completedAt: new Date()
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/completed successfully/i)).toBeInTheDocument();
      expect(screen.getByText('100%')).toBeInTheDocument();
      expect(onComplete).toHaveBeenCalledWith({ documentId: 'doc-123' });
    });
  });

  it('should handle errors', async () => {
    const onError = vi.fn();
    render(<ProcessingStatusDashboard jobId="test-job-123" onError={onError} />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    mockWebSocket.simulateMessage({
      type: 'error',
      jobId: 'test-job-123',
      data: {
        stage: 'EXTRACT',
        error: 'Failed to extract requirements',
        failedAt: new Date()
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/processing failed/i)).toBeInTheDocument();
      expect(screen.getByText(/failed to extract requirements/i)).toBeInTheDocument();
      expect(onError).toHaveBeenCalledWith('Failed to extract requirements');
    });
  });

  it('should display error with retry option', async () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    mockWebSocket.simulateMessage({
      type: 'error',
      jobId: 'test-job-123',
      data: {
        stage: 'DRAFT',
        error: 'AI service timeout',
        failedAt: new Date()
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/retry processing/i)).toBeInTheDocument();
      expect(screen.getByText(/troubleshooting tips/i)).toBeInTheDocument();
    });
  });

  it('should handle cancellation', async () => {
    const onCancel = vi.fn();
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true })
      } as Response)
    );

    global.confirm = vi.fn(() => true);

    render(<ProcessingStatusDashboard jobId="test-job-123" onCancel={onCancel} />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    mockWebSocket.simulateMessage({
      type: 'progress',
      jobId: 'test-job-123',
      data: {
        stage: 'SEGMENT',
        progress: 30,
        message: 'Segmenting content...',
        estimatedTimeRemaining: 90
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/cancel/i)).toBeInTheDocument();
    });

    const cancelButton = screen.getByText(/cancel/i);
    fireEvent.click(cancelButton);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/meeting-document-generator/processing/test-job-123/cancel',
        expect.objectContaining({
          method: 'POST'
        })
      );
      expect(onCancel).toHaveBeenCalled();
    });
  });

  it('should show connection status', async () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    mockWebSocket.simulateMessage({
      type: 'progress',
      jobId: 'test-job-123',
      data: {
        stage: 'INGEST',
        progress: 10,
        message: 'Starting...',
        estimatedTimeRemaining: 180
      }
    });

    await waitFor(() => {
      expect(screen.getByText('Connected')).toBeInTheDocument();
    });
  });

  it('should format time remaining correctly', async () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    // Test seconds
    mockWebSocket.simulateMessage({
      type: 'progress',
      jobId: 'test-job-123',
      data: {
        stage: 'INGEST',
        progress: 10,
        message: 'Processing...',
        estimatedTimeRemaining: 45
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/45s/i)).toBeInTheDocument();
    });

    // Test minutes
    mockWebSocket.simulateMessage({
      type: 'progress',
      jobId: 'test-job-123',
      data: {
        stage: 'EXTRACT',
        progress: 50,
        message: 'Processing...',
        estimatedTimeRemaining: 125
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/2m 5s/i)).toBeInTheDocument();
    });
  });

  it('should display stage progress indicators', async () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    mockWebSocket.simulateMessage({
      type: 'progress',
      jobId: 'test-job-123',
      data: {
        stage: 'DRAFT',
        progress: 70,
        message: 'Generating draft...',
        estimatedTimeRemaining: 45
      }
    });

    await waitFor(() => {
      // INGEST, SEGMENT, EXTRACT should be completed
      // DRAFT should be active
      // POLISH, RENDER should be pending
      const draftStage = screen.getByText('DRAFT');
      expect(draftStage).toBeInTheDocument();
    });
  });

  it('should limit activity logs to 50 entries', async () => {
    render(<ProcessingStatusDashboard jobId="test-job-123" />);

    await waitFor(() => {
      expect(mockWebSocket.onopen).toBeTruthy();
    });

    // Send 60 progress messages
    for (let i = 0; i < 60; i++) {
      mockWebSocket.simulateMessage({
        type: 'progress',
        jobId: 'test-job-123',
        data: {
          stage: 'EXTRACT',
          progress: i,
          message: `Processing step ${i}`,
          estimatedTimeRemaining: 60 - i
        }
      });
    }

    await waitFor(() => {
      const logs = screen.getAllByText(/processing step/i);
      // Should only show last 50
      expect(logs.length).toBeLessThanOrEqual(50);
    });
  });
});
