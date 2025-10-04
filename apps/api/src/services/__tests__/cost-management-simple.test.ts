import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Redis from 'ioredis-mock';

// Mock the database
vi.mock('../../lib/db', () => ({
  db: {
    costThreshold: {
      create: vi.fn(),
      findMany: vi.fn()
    },
    aiUsage: {
      create: vi.fn(),
      findMany: vi.fn()
    },
    costAlert: {
      create: vi.fn()
    }
  }
}));

describe('Cost Management Service - Simple Tests', () => {
  let redis: Redis;

  beforeEach(() => {
    redis = new Redis();
  });

  afterEach(async () => {
    await redis.flushall();
    vi.clearAllMocks();
  });

  it('should create Redis instance', () => {
    expect(redis).toBeDefined();
  });

  it('should be able to set and get values in Redis', async () => {
    await redis.set('test-key', 'test-value');
    const value = await redis.get('test-key');
    expect(value).toBe('test-value');
  });

  it('should be able to use hash operations', async () => {
    await redis.hmset('test-hash', {
      tokens: '1000',
      cost: '0.02',
      requests: '5'
    });

    const result = await redis.hmget('test-hash', 'tokens', 'cost', 'requests');
    expect(result).toEqual(['1000', '0.02', '5']);
  });
});