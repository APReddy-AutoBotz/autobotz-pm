// Redis configuration for meeting document generator
// Using a simplified approach to avoid complex type issues

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db: number;
  keyPrefix?: string;
}

// Default Redis configuration
const defaultConfig: RedisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0'),
  keyPrefix: process.env.REDIS_KEY_PREFIX || 'mdg:',
};

// Mock Redis client for development
class MockRedis {
  private data: Map<string, string> = new Map();
  private subscribers: Map<string, Function[]> = new Map();

  async get(key: string): Promise<string | null> {
    return this.data.get(key) || null;
  }

  async set(key: string, value: string): Promise<'OK'> {
    this.data.set(key, value);
    return 'OK';
  }

  async setex(key: string, seconds: number, value: string): Promise<'OK'> {
    this.data.set(key, value);
    // In a real implementation, we'd set expiration
    return 'OK';
  }

  async del(key: string | string[]): Promise<number> {
    if (Array.isArray(key)) {
      let deleted = 0;
      for (const k of key) {
        if (this.data.delete(k)) deleted++;
      }
      return deleted;
    } else {
      return this.data.delete(key) ? 1 : 0;
    }
  }

  async keys(pattern: string): Promise<string[]> {
    const keys = Array.from(this.data.keys());
    // Simple pattern matching - in production use proper Redis pattern matching
    if (pattern.includes('*')) {
      const regex = new RegExp(pattern.replace(/\*/g, '.*'));
      return keys.filter(key => regex.test(key));
    }
    return keys.filter(key => key.includes(pattern));
  }

  async expire(key: string, seconds: number): Promise<number> {
    // Mock implementation - in production this would set actual expiration
    return this.data.has(key) ? 1 : 0;
  }

  async zadd(key: string, score: number, member: string): Promise<number> {
    // Mock sorted set implementation
    this.data.set(`${key}:${member}`, JSON.stringify({ score, member }));
    return 1;
  }

  async zrevrange(key: string, start: number, stop: number): Promise<string[]> {
    // Mock implementation - return members in reverse score order
    const members: Array<{ score: number; member: string; data: string }> = [];
    for (const [k, v] of this.data.entries()) {
      if (k.startsWith(`${key}:`)) {
        const parsed = JSON.parse(v);
        members.push({ ...parsed, data: parsed.member });
      }
    }
    return members
      .sort((a, b) => b.score - a.score)
      .slice(start, stop + 1)
      .map(m => m.data);
  }

  async zrem(key: string, member: string): Promise<number> {
    return this.data.delete(`${key}:${member}`) ? 1 : 0;
  }

  async zcard(key: string): Promise<number> {
    let count = 0;
    for (const k of this.data.keys()) {
      if (k.startsWith(`${key}:`)) count++;
    }
    return count;
  }

  async publish(channel: string, message: string): Promise<number> {
    const callbacks = this.subscribers.get(channel) || [];
    callbacks.forEach(callback => callback(channel, message));
    return callbacks.length;
  }

  async subscribe(channel: string): Promise<void> {
    if (!this.subscribers.has(channel)) {
      this.subscribers.set(channel, []);
    }
  }

  async unsubscribe(channel: string): Promise<void> {
    this.subscribers.delete(channel);
  }

  on(_event: string, _callback: Function): void {
    // Mock event handling
  }

  async quit(): Promise<'OK'> {
    this.data.clear();
    this.subscribers.clear();
    return 'OK';
  }
}

// Redis client instances
let redisClient: MockRedis | null = null;
let redisSubscriber: MockRedis | null = null;
let redisPublisher: MockRedis | null = null;

// Initialize Redis connections
export function initializeRedis(config: Partial<RedisConfig> = {}): void {
  const finalConfig = { ...defaultConfig, ...config };

  // For development, use mock Redis clients
  redisClient = new MockRedis();
  redisSubscriber = new MockRedis();
  redisPublisher = new MockRedis();

  // Error handling for mock clients (no-op)
  redisClient.on('error', (_err: any) => {
    // Mock error handling
  });

  redisSubscriber.on('error', (_err: any) => {
    // Mock error handling
  });

  redisPublisher.on('error', (_err: any) => {
    // Mock error handling
  });
}

// Get Redis client instances
export function getRedisClient(): MockRedis {
  if (!redisClient) {
    initializeRedis();
  }
  return redisClient!;
}

export function getRedisSubscriber(): MockRedis {
  if (!redisSubscriber) {
    initializeRedis();
  }
  return redisSubscriber!;
}

export function getRedisPublisher(): MockRedis {
  if (!redisPublisher) {
    initializeRedis();
  }
  return redisPublisher!;
}

// Cache utilities for meeting document generator
export class DocumentCache {
  private client: MockRedis;
  private defaultTTL: number = 3600; // 1 hour

  constructor(client?: MockRedis) {
    this.client = client || getRedisClient();
  }

  // Cache processing job status
  async cacheJobStatus(jobId: string, status: any, ttl: number = this.defaultTTL): Promise<void> {
    await this.client.setex(`job:${jobId}`, ttl, JSON.stringify(status));
  }

  // Get cached job status
  async getJobStatus(jobId: string): Promise<any | null> {
    const cached = await this.client.get(`job:${jobId}`);
    return cached ? JSON.parse(cached) : null;
  }

  // Cache document processing results
  async cacheDocumentResult(documentId: string, result: any, ttl: number = this.defaultTTL): Promise<void> {
    await this.client.setex(`doc:${documentId}`, ttl, JSON.stringify(result));
  }

  // Get cached document result
  async getDocumentResult(documentId: string): Promise<any | null> {
    const cached = await this.client.get(`doc:${documentId}`);
    return cached ? JSON.parse(cached) : null;
  }

  // Cache AI model responses to avoid duplicate processing
  async cacheAIResponse(inputHash: string, response: any, ttl: number = 86400): Promise<void> {
    await this.client.setex(`ai:${inputHash}`, ttl, JSON.stringify(response));
  }

  // Get cached AI response
  async getAIResponse(inputHash: string): Promise<any | null> {
    const cached = await this.client.get(`ai:${inputHash}`);
    return cached ? JSON.parse(cached) : null;
  }

  // Cache transcription results
  async cacheTranscription(fileId: string, transcription: any, ttl: number = 86400): Promise<void> {
    await this.client.setex(`transcript:${fileId}`, ttl, JSON.stringify(transcription));
  }

  // Get cached transcription
  async getTranscription(fileId: string): Promise<any | null> {
    const cached = await this.client.get(`transcript:${fileId}`);
    return cached ? JSON.parse(cached) : null;
  }

  // Clear cache for a specific pattern
  async clearCache(pattern: string): Promise<void> {
    const keys = await this.client.keys(pattern);
    if (keys.length > 0) {
      await this.client.del(keys);
    }
  }

  // Set cache expiration
  async expire(key: string, ttl: number): Promise<void> {
    await this.client.expire(key, ttl);
  }
}

// Job queue utilities
export class JobQueue {
  private client: MockRedis;
  private queueName: string;

  constructor(queueName: string = 'document-processing', client?: MockRedis) {
    this.client = client || getRedisClient();
    this.queueName = queueName;
  }

  // Add job to queue
  async addJob(jobData: any, priority: number = 0): Promise<string> {
    const jobId = `job:${Date.now()}:${Math.random().toString(36).substr(2, 9)}`;
    const job = {
      id: jobId,
      data: jobData,
      priority,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };

    await this.client.zadd(this.queueName, priority, JSON.stringify(job));
    return jobId;
  }

  // Get next job from queue
  async getNextJob(): Promise<any | null> {
    const jobs = await this.client.zrevrange(this.queueName, 0, 0);
    if (jobs.length === 0) return null;

    const job = JSON.parse(jobs[0]);
    await this.client.zrem(this.queueName, jobs[0]);
    return job;
  }

  // Get queue length
  async getQueueLength(): Promise<number> {
    return await this.client.zcard(this.queueName);
  }

  // Clear queue
  async clearQueue(): Promise<void> {
    await this.client.del(this.queueName);
  }
}

// Real-time updates using pub/sub
export class RealtimeUpdates {
  private publisher: MockRedis;
  private subscriber: MockRedis;

  constructor() {
    this.publisher = getRedisPublisher();
    this.subscriber = getRedisSubscriber();
  }

  // Publish processing status update
  async publishJobUpdate(jobId: string, update: any): Promise<void> {
    await this.publisher.publish(`job:${jobId}`, JSON.stringify(update));
  }

  // Publish document update
  async publishDocumentUpdate(documentId: string, update: any): Promise<void> {
    await this.publisher.publish(`doc:${documentId}`, JSON.stringify(update));
  }

  // Subscribe to job updates
  async subscribeToJob(jobId: string, callback: (update: any) => void): Promise<void> {
    await this.subscriber.subscribe(`job:${jobId}`);
    this.subscriber.on('message', (channel: any, message: any) => {
      if (channel === `job:${jobId}`) {
        callback(JSON.parse(message));
      }
    });
  }

  // Subscribe to document updates
  async subscribeToDocument(documentId: string, callback: (update: any) => void): Promise<void> {
    await this.subscriber.subscribe(`doc:${documentId}`);
    this.subscriber.on('message', (channel: any, message: any) => {
      if (channel === `doc:${documentId}`) {
        callback(JSON.parse(message));
      }
    });
  }

  // Unsubscribe from updates
  async unsubscribe(channel: string): Promise<void> {
    await this.subscriber.unsubscribe(channel);
  }
}

// Cleanup function
export async function closeRedisConnections(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
  if (redisSubscriber) {
    await redisSubscriber.quit();
    redisSubscriber = null;
  }
  if (redisPublisher) {
    await redisPublisher.quit();
    redisPublisher = null;
  }
}

// Export instances
export const documentCache = new DocumentCache();
export const jobQueue = new JobQueue();
export const realtimeUpdates = new RealtimeUpdates();