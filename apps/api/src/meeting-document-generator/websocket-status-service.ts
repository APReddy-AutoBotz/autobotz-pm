// WebSocket Status Service
// Provides real-time status updates for document processing pipeline

import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { URL } from 'url';
import jwt from 'jsonwebtoken';
import { processingOrchestrator, type ProgressUpdate } from './processing-pipeline-orchestrator.js';

export interface WebSocketClient {
  id: string;
  socket: WebSocket;
  userId: string;
  orgId: string;
  subscribedJobs: Set<string>;
  lastPing: number;
}

export interface StatusMessage {
  type: 'progress' | 'error' | 'completed' | 'cancelled' | 'ping' | 'pong';
  jobId?: string;
  data?: any;
  timestamp: number;
}

export class WebSocketStatusService {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, WebSocketClient> = new Map();
  private pingInterval: NodeJS.Timeout | null = null;
  private readonly PING_INTERVAL = 30000; // 30 seconds
  private readonly CLIENT_TIMEOUT = 60000; // 60 seconds

  constructor() {
    this.setupProcessingListeners();
  }

  /**
   * Initialize WebSocket server
   */
  initialize(server: any): void {
    this.wss = new WebSocketServer({ 
      server,
      path: '/ws/processing-status',
      verifyClient: this.verifyClient.bind(this)
    });

    this.wss.on('connection', this.handleConnection.bind(this));
    this.startPingInterval();

    console.log('WebSocket Status Service initialized');
  }

  /**
   * Verify client authentication
   */
  private verifyClient(info: { origin: string; secure: boolean; req: IncomingMessage }): boolean {
    try {
      const url = new URL(info.req.url || '', `http://${info.req.headers.host}`);
      const token = url.searchParams.get('token');

      if (!token) {
        console.warn('WebSocket connection rejected: No token provided');
        return false;
      }

      // Verify JWT token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret') as any;
      
      if (!decoded.userId || !decoded.orgId) {
        console.warn('WebSocket connection rejected: Invalid token payload');
        return false;
      }

      // Store user info in request for later use
      (info.req as any).userId = decoded.userId;
      (info.req as any).orgId = decoded.orgId;

      return true;
    } catch (error) {
      console.warn('WebSocket connection rejected: Token verification failed', error);
      return false;
    }
  }

  /**
   * Handle new WebSocket connection
   */
  private handleConnection(socket: WebSocket, request: IncomingMessage): void {
    const clientId = this.generateClientId();
    const userId = (request as any).userId;
    const orgId = (request as any).orgId;

    const client: WebSocketClient = {
      id: clientId,
      socket,
      userId,
      orgId,
      subscribedJobs: new Set(),
      lastPing: Date.now()
    };

    this.clients.set(clientId, client);

    console.log(`WebSocket client connected: ${clientId} (user: ${userId}, org: ${orgId})`);

    // Set up message handlers
    socket.on('message', (data) => this.handleMessage(client, data));
    socket.on('close', () => this.handleDisconnection(client));
    socket.on('error', (error) => this.handleError(client, error));
    socket.on('pong', () => this.handlePong(client));

    // Send welcome message
    this.sendMessage(client, {
      type: 'ping',
      data: { message: 'Connected to processing status service' },
      timestamp: Date.now()
    });
  }

  /**
   * Handle incoming messages from clients
   */
  private handleMessage(client: WebSocketClient, data: Buffer): void {
    try {
      const message = JSON.parse(data.toString()) as StatusMessage;

      switch (message.type) {
        case 'ping':
          this.handlePing(client);
          break;
        
        case 'pong':
          this.handlePong(client);
          break;

        default:
          console.warn(`Unknown message type from client ${client.id}:`, message.type);
      }
    } catch (error) {
      console.error(`Error parsing message from client ${client.id}:`, error);
    }
  }

  /**
   * Handle client disconnection
   */
  private handleDisconnection(client: WebSocketClient): void {
    console.log(`WebSocket client disconnected: ${client.id}`);
    this.clients.delete(client.id);
  }

  /**
   * Handle client errors
   */
  private handleError(client: WebSocketClient, error: Error): void {
    console.error(`WebSocket client error ${client.id}:`, error);
    this.clients.delete(client.id);
  }

  /**
   * Handle ping from client
   */
  private handlePing(client: WebSocketClient): void {
    client.lastPing = Date.now();
    this.sendMessage(client, {
      type: 'pong',
      timestamp: Date.now()
    });
  }

  /**
   * Handle pong from client
   */
  private handlePong(client: WebSocketClient): void {
    client.lastPing = Date.now();
  }

  /**
   * Subscribe client to job updates
   */
  subscribeToJob(userId: string, orgId: string, jobId: string): void {
    for (const client of this.clients.values()) {
      if (client.userId === userId && client.orgId === orgId) {
        client.subscribedJobs.add(jobId);
        console.log(`Client ${client.id} subscribed to job ${jobId}`);
      }
    }
  }

  /**
   * Unsubscribe client from job updates
   */
  unsubscribeFromJob(userId: string, orgId: string, jobId: string): void {
    for (const client of this.clients.values()) {
      if (client.userId === userId && client.orgId === orgId) {
        client.subscribedJobs.delete(jobId);
        console.log(`Client ${client.id} unsubscribed from job ${jobId}`);
      }
    }
  }

  /**
   * Broadcast progress update to subscribed clients
   */
  private broadcastProgress(update: ProgressUpdate): void {
    const message: StatusMessage = {
      type: 'progress',
      jobId: update.jobId,
      data: {
        stage: update.stage,
        progress: update.progress,
        message: update.message,
        estimatedTimeRemaining: update.estimatedTimeRemaining,
        error: update.error,
        stageData: update.data
      },
      timestamp: Date.now()
    };

    this.broadcastToSubscribers(update.jobId, message);
  }

  /**
   * Broadcast job completion
   */
  private broadcastCompletion(jobId: string, result: any): void {
    const message: StatusMessage = {
      type: 'completed',
      jobId,
      data: {
        result,
        completedAt: new Date()
      },
      timestamp: Date.now()
    };

    this.broadcastToSubscribers(jobId, message);
  }

  /**
   * Broadcast job error
   */
  private broadcastError(jobId: string, stage: string, error: string): void {
    const message: StatusMessage = {
      type: 'error',
      jobId,
      data: {
        stage,
        error,
        failedAt: new Date()
      },
      timestamp: Date.now()
    };

    this.broadcastToSubscribers(jobId, message);
  }

  /**
   * Broadcast job cancellation
   */
  private broadcastCancellation(jobId: string): void {
    const message: StatusMessage = {
      type: 'cancelled',
      jobId,
      data: {
        cancelledAt: new Date()
      },
      timestamp: Date.now()
    };

    this.broadcastToSubscribers(jobId, message);
  }

  /**
   * Broadcast message to clients subscribed to a specific job
   */
  private broadcastToSubscribers(jobId: string, message: StatusMessage): void {
    let sentCount = 0;

    for (const client of this.clients.values()) {
      if (client.subscribedJobs.has(jobId)) {
        if (this.sendMessage(client, message)) {
          sentCount++;
        }
      }
    }

    if (sentCount > 0) {
      console.log(`Broadcasted ${message.type} for job ${jobId} to ${sentCount} clients`);
    }
  }

  /**
   * Send message to specific client
   */
  private sendMessage(client: WebSocketClient, message: StatusMessage): boolean {
    try {
      if (client.socket.readyState === WebSocket.OPEN) {
        client.socket.send(JSON.stringify(message));
        return true;
      } else {
        console.warn(`Cannot send message to client ${client.id}: WebSocket not open`);
        return false;
      }
    } catch (error) {
      console.error(`Error sending message to client ${client.id}:`, error);
      this.clients.delete(client.id);
      return false;
    }
  }

  /**
   * Setup listeners for processing orchestrator events
   */
  private setupProcessingListeners(): void {
    processingOrchestrator.on('progress', (update: ProgressUpdate) => {
      this.broadcastProgress(update);
    });

    processingOrchestrator.on('pipelineCompleted', ({ jobId, result }) => {
      this.broadcastCompletion(jobId, result);
    });

    processingOrchestrator.on('pipelineError', ({ jobId, stage, error }) => {
      this.broadcastError(jobId, stage, error);
    });

    processingOrchestrator.on('jobCancelled', ({ jobId }) => {
      this.broadcastCancellation(jobId);
    });
  }

  /**
   * Start ping interval to keep connections alive
   */
  private startPingInterval(): void {
    this.pingInterval = setInterval(() => {
      const now = Date.now();
      const clientsToRemove: string[] = [];

      for (const [clientId, client] of this.clients.entries()) {
        // Check if client has timed out
        if (now - client.lastPing > this.CLIENT_TIMEOUT) {
          console.log(`Client ${clientId} timed out, removing`);
          clientsToRemove.push(clientId);
          continue;
        }

        // Send ping
        if (!this.sendMessage(client, {
          type: 'ping',
          timestamp: now
        })) {
          clientsToRemove.push(clientId);
        }
      }

      // Remove timed out clients
      for (const clientId of clientsToRemove) {
        const client = this.clients.get(clientId);
        if (client) {
          try {
            client.socket.terminate();
          } catch (error) {
            // Ignore errors when terminating
          }
          this.clients.delete(clientId);
        }
      }
    }, this.PING_INTERVAL);
  }

  /**
   * Generate unique client ID
   */
  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  /**
   * Get connected clients count
   */
  getConnectedClientsCount(): number {
    return this.clients.size;
  }

  /**
   * Get clients by organization
   */
  getClientsByOrg(orgId: string): WebSocketClient[] {
    return Array.from(this.clients.values()).filter(client => client.orgId === orgId);
  }

  /**
   * Get subscription statistics
   */
  getSubscriptionStats(): {
    totalClients: number;
    totalSubscriptions: number;
    jobSubscriptions: Record<string, number>;
  } {
    const jobSubscriptions: Record<string, number> = {};
    let totalSubscriptions = 0;

    for (const client of this.clients.values()) {
      totalSubscriptions += client.subscribedJobs.size;
      
      for (const jobId of client.subscribedJobs) {
        jobSubscriptions[jobId] = (jobSubscriptions[jobId] || 0) + 1;
      }
    }

    return {
      totalClients: this.clients.size,
      totalSubscriptions,
      jobSubscriptions
    };
  }

  /**
   * Shutdown the service
   */
  shutdown(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }

    // Close all client connections
    for (const client of this.clients.values()) {
      try {
        client.socket.close();
      } catch (error) {
        // Ignore errors during shutdown
      }
    }

    this.clients.clear();

    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }

    console.log('WebSocket Status Service shut down');
  }
}

// Export singleton instance
export const webSocketStatusService = new WebSocketStatusService();