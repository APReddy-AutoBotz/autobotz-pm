// Performance Optimization Service
// Implements caching, parallel processing, and performance monitoring for 3-minute target

import { EventEmitter } from 'events';
import { redis } from '../../../packages/db/src/redis.js';
import { logger } from '../lib/logger.js';
import type { ProcessingStage } from '../../../packages/types/src/meeting-document-generator.js';

export interface CacheConfig {
  enabled: boolean;
  ttl: number; // Time to live in seconds
  keyPrefix: string;
  maxSize?: number; // Max cache size in MB
}

export interface ParallelProcessingConfig {
  enabled: boolean;
  maxConcurrency: number;
  batchSize: number;
  timeout: number;
}

export interface PerformanceMetrics {
  operationName: string;
  duration: number;
  cacheHit: boolean;
  parallelized: boolean;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface OptimizationResult<T> {
  data: T;
  cached: boolean;
  duration: number;
  optimizations: string[];
}

export class PerformanceOptimizationService extends EventEmitter {
  private cacheConfig: CacheConfig;
  private parallelConfig: ParallelProcessingConfig;
  private metrics: PerformanceMetrics[] = [];
  private operationTimings: Map<string, number[]> = new Map();
  private cacheHitRates: Map<string, { hits: number; misses: number }> = new Map();

  constructor(
    cacheConfig?: Partial<CacheConfig>,
    parallelConfig?: Partial<ParallelProcessingConfig>
  ) {
    super();
    
    this.cacheConfig = {
      enabled: cacheConfig?.enabled ?? true,
      ttl: cacheConfig?.ttl ?? 3600, // 1 hour default
      keyPrefix: cacheConfig?.keyPrefix ?? 'mdg:cache:',
      maxSize: cacheConfig?.maxSize ?? 100 // 100MB default
    };

    this.parallelConfig = {
      enabled: parallelConfig?.enabled ?? true,
      maxConcurrency: parallelConfig?.maxConcurrency ?? 5,
      batchSize: parallelConfig?.batchSize ?? 10,
      timeout: parallelConfig?.timeout ?? 30000
    };
  }

  /**
   * Execute operation with caching
   */
  async withCache<T>(
    cacheKey: string,
    operation: () => Promise<T>,
    options?: {
      ttl?: number;
      forceRefresh?: boolean;
      tags?: string[];
    }
  ): Promise<OptimizationResult<T>> {
    const startTime = Date.now();
    const optimizations: string[] = [];
    const fullKey = `${this.cacheConfig.keyPrefix}${cacheKey}`;

    // Check if caching is enabled and not forcing refresh
    if (this.cacheConfig.enabled && !options?.forceRefresh) {
      try {
        const cached = await redis.get(fullKey);
        
        if (cached) {
          const data = JSON.parse(cached) as T;
          const duration = Date.now() - startTime;
          
          this.recordCacheHit(cacheKey, true);
          this.recordMetric({
            operationName: cacheKey,
            duration,
            cacheHit: true,
            parallelized: false,
            timestamp: new Date()
          });

          optimizations.push('cache-hit');
          
          return {
            data,
            cached: true,
            duration,
            optimizations
          };
        }
      } catch (error) {
        logger.warn(`Cache read error for ${cacheKey}:`, error);
      }
    }

    // Execute operation
    this.recordCacheHit(cacheKey, false);
    const data = await operation();
    const duration = Date.now() - startTime;

    // Store in cache
    if (this.cacheConfig.enabled) {
      try {
        const ttl = options?.ttl ?? this.cacheConfig.ttl;
        await redis.setex(fullKey, ttl, JSON.stringify(data));
        
        // Store tags for cache invalidation
        if (options?.tags) {
          for (const tag of options.tags) {
            const tagKey = `${this.cacheConfig.keyPrefix}tag:${tag}`;
            await redis.sadd(tagKey, fullKey);
            await redis.expire(tagKey, ttl);
          }
        }
        
        optimizations.push('cache-stored');
      } catch (error) {
        logger.warn(`Cache write error for ${cacheKey}:`, error);
      }
    }

    this.recordMetric({
      operationName: cacheKey,
      duration,
      cacheHit: false,
      parallelized: false,
      timestamp: new Date()
    });

    return {
      data,
      cached: false,
      duration,
      optimizations
    };
  }

  /**
   * Execute operations in parallel with concurrency control
   */
  async executeParallel<T, R>(
    items: T[],
    operation: (item: T, index: number) => Promise<R>,
    options?: {
      maxConcurrency?: number;
      batchSize?: number;
      onProgress?: (completed: number, total: number) => void;
    }
  ): Promise<OptimizationResult<R[]>> {
    const startTime = Date.now();
    const optimizations: string[] = [];

    if (!this.parallelConfig.enabled || items.length <= 1) {
      // Execute sequentially
      const results: R[] = [];
      for (let i = 0; i < items.length; i++) {
        results.push(await operation(items[i], i));
        options?.onProgress?.(i + 1, items.length);
      }
      
      return {
        data: results,
        cached: false,
        duration: Date.now() - startTime,
        optimizations: ['sequential']
      };
    }

    const maxConcurrency = options?.maxConcurrency ?? this.parallelConfig.maxConcurrency;
    const batchSize = options?.batchSize ?? this.parallelConfig.batchSize;
    
    optimizations.push(`parallel-${maxConcurrency}x`);

    // Process in batches with concurrency control
    const results: R[] = new Array(items.length);
    let completed = 0;

    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, Math.min(i + batchSize, items.length));
      const batchPromises: Promise<void>[] = [];

      for (let j = 0; j < batch.length; j += maxConcurrency) {
        const chunk = batch.slice(j, Math.min(j + maxConcurrency, batch.length));
        const chunkPromises = chunk.map(async (item, chunkIndex) => {
          const globalIndex = i + j + chunkIndex;
          try {
            results[globalIndex] = await operation(item, globalIndex);
            completed++;
            options?.onProgress?.(completed, items.length);
          } catch (error) {
            logger.error(`Parallel operation failed for item ${globalIndex}:`, error);
            throw error;
          }
        });

        batchPromises.push(Promise.all(chunkPromises).then(() => {}));
      }

      await Promise.all(batchPromises);
    }

    const duration = Date.now() - startTime;
    
    this.recordMetric({
      operationName: 'parallel-execution',
      duration,
      cacheHit: false,
      parallelized: true,
      timestamp: new Date(),
      metadata: {
        itemCount: items.length,
        concurrency: maxConcurrency,
        batchSize
      }
    });

    return {
      data: results,
      cached: false,
      duration,
      optimizations
    };
  }

  /**
   * Invalidate cache by key or tag
   */
  async invalidateCache(keyOrTag: string, isTag: boolean = false): Promise<void> {
    try {
      if (isTag) {
        // Invalidate all keys with this tag
        const tagKey = `${this.cacheConfig.keyPrefix}tag:${keyOrTag}`;
        const keys = await redis.smembers(tagKey);
        
        if (keys.length > 0) {
          await redis.del(...keys);
          await redis.del(tagKey);
          logger.info(`Invalidated ${keys.length} cache entries for tag: ${keyOrTag}`);
        }
      } else {
        // Invalidate specific key
        const fullKey = `${this.cacheConfig.keyPrefix}${keyOrTag}`;
        await redis.del(fullKey);
        logger.info(`Invalidated cache key: ${keyOrTag}`);
      }
    } catch (error) {
      logger.error(`Cache invalidation error:`, error);
    }
  }

  /**
   * Warm up cache with frequently accessed data
   */
  async warmupCache(
    operations: Array<{
      key: string;
      operation: () => Promise<any>;
      ttl?: number;
      tags?: string[];
    }>
  ): Promise<void> {
    logger.info(`Warming up cache with ${operations.length} operations...`);
    
    const results = await this.executeParallel(
      operations,
      async (op) => {
        return this.withCache(op.key, op.operation, {
          ttl: op.ttl,
          forceRefresh: true,
          tags: op.tags
        });
      },
      { maxConcurrency: 3 }
    );

    logger.info(`Cache warmup completed in ${results.duration}ms`);
  }

  /**
   * Optimize AI processing pipeline for speed
   */
  async optimizeAIProcessing<T>(
    stage: ProcessingStage,
    content: any,
    processor: (content: any) => Promise<T>,
    options?: {
      cacheKey?: string;
      cacheTTL?: number;
      enableStreaming?: boolean;
    }
  ): Promise<OptimizationResult<T>> {
    const startTime = Date.now();
    const optimizations: string[] = [];

    // Generate cache key if not provided
    const cacheKey = options?.cacheKey ?? this.generateCacheKey(stage, content);

    // Try cache first
    if (options?.cacheKey) {
      const cached = await this.withCache(
        cacheKey,
        async () => processor(content),
        { ttl: options?.cacheTTL }
      );

      if (cached.cached) {
        return cached;
      }
    }

    // Execute with optimizations
    let result: T;
    
    if (options?.enableStreaming && this.supportsStreaming(stage)) {
      optimizations.push('streaming');
      result = await this.processWithStreaming(content, processor);
    } else {
      result = await processor(content);
    }

    const duration = Date.now() - startTime;

    // Cache result if key provided
    if (options?.cacheKey) {
      try {
        const fullKey = `${this.cacheConfig.keyPrefix}${cacheKey}`;
        await redis.setex(
          fullKey,
          options?.cacheTTL ?? this.cacheConfig.ttl,
          JSON.stringify(result)
        );
        optimizations.push('cache-stored');
      } catch (error) {
        logger.warn(`Failed to cache AI processing result:`, error);
      }
    }

    this.recordMetric({
      operationName: `ai-${stage}`,
      duration,
      cacheHit: false,
      parallelized: false,
      timestamp: new Date(),
      metadata: { stage, optimizations }
    });

    return {
      data: result,
      cached: false,
      duration,
      optimizations
    };
  }

  /**
   * Batch process multiple items with deduplication
   */
  async batchProcess<T, R>(
    items: T[],
    processor: (items: T[]) => Promise<R[]>,
    options?: {
      deduplicateBy?: (item: T) => string;
      maxBatchSize?: number;
    }
  ): Promise<OptimizationResult<R[]>> {
    const startTime = Date.now();
    const optimizations: string[] = [];

    // Deduplicate if function provided
    let processItems = items;
    const deduplicationMap = new Map<string, number[]>();
    
    if (options?.deduplicateBy) {
      const uniqueItems: T[] = [];
      const seen = new Set<string>();
      
      items.forEach((item, index) => {
        const key = options.deduplicateBy!(item);
        if (!seen.has(key)) {
          seen.add(key);
          uniqueItems.push(item);
          deduplicationMap.set(key, [index]);
        } else {
          const indices = deduplicationMap.get(key)!;
          indices.push(index);
        }
      });
      
      processItems = uniqueItems;
      optimizations.push(`deduplicated-${items.length - uniqueItems.length}`);
    }

    // Process in batches
    const maxBatchSize = options?.maxBatchSize ?? this.parallelConfig.batchSize;
    const allResults: R[] = [];

    for (let i = 0; i < processItems.length; i += maxBatchSize) {
      const batch = processItems.slice(i, Math.min(i + maxBatchSize, processItems.length));
      const batchResults = await processor(batch);
      allResults.push(...batchResults);
    }

    // Reconstruct results with duplicates if deduplication was used
    let finalResults = allResults;
    if (options?.deduplicateBy) {
      finalResults = new Array(items.length);
      let resultIndex = 0;
      
      for (const [key, indices] of deduplicationMap.entries()) {
        const result = allResults[resultIndex++];
        indices.forEach(index => {
          finalResults[index] = result;
        });
      }
    }

    const duration = Date.now() - startTime;
    optimizations.push(`batched-${Math.ceil(processItems.length / maxBatchSize)}`);

    return {
      data: finalResults,
      cached: false,
      duration,
      optimizations
    };
  }

  /**
   * Get performance metrics
   */
  getMetrics(options?: {
    operationName?: string;
    since?: Date;
    limit?: number;
  }): PerformanceMetrics[] {
    let filtered = this.metrics;

    if (options?.operationName) {
      filtered = filtered.filter(m => m.operationName === options.operationName);
    }

    if (options?.since) {
      filtered = filtered.filter(m => m.timestamp >= options.since!);
    }

    if (options?.limit) {
      filtered = filtered.slice(-options.limit);
    }

    return filtered;
  }

  /**
   * Get cache statistics
   */
  getCacheStatistics(): {
    hitRate: number;
    operations: Array<{
      operation: string;
      hits: number;
      misses: number;
      hitRate: number;
    }>;
  } {
    const operations = Array.from(this.cacheHitRates.entries()).map(([operation, stats]) => ({
      operation,
      hits: stats.hits,
      misses: stats.misses,
      hitRate: stats.hits / (stats.hits + stats.misses)
    }));

    const totalHits = operations.reduce((sum, op) => sum + op.hits, 0);
    const totalMisses = operations.reduce((sum, op) => sum + op.misses, 0);
    const hitRate = totalHits / (totalHits + totalMisses) || 0;

    return {
      hitRate,
      operations
    };
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary(): {
    averageDuration: number;
    cacheHitRate: number;
    parallelizationRate: number;
    totalOperations: number;
    operationBreakdown: Record<string, {
      count: number;
      avgDuration: number;
      cacheHitRate: number;
    }>;
  } {
    const totalOperations = this.metrics.length;
    
    if (totalOperations === 0) {
      return {
        averageDuration: 0,
        cacheHitRate: 0,
        parallelizationRate: 0,
        totalOperations: 0,
        operationBreakdown: {}
      };
    }

    const totalDuration = this.metrics.reduce((sum, m) => sum + m.duration, 0);
    const cacheHits = this.metrics.filter(m => m.cacheHit).length;
    const parallelized = this.metrics.filter(m => m.parallelized).length;

    const operationBreakdown: Record<string, {
      count: number;
      avgDuration: number;
      cacheHitRate: number;
    }> = {};

    for (const metric of this.metrics) {
      if (!operationBreakdown[metric.operationName]) {
        operationBreakdown[metric.operationName] = {
          count: 0,
          avgDuration: 0,
          cacheHitRate: 0
        };
      }

      const breakdown = operationBreakdown[metric.operationName];
      breakdown.count++;
      breakdown.avgDuration = (breakdown.avgDuration * (breakdown.count - 1) + metric.duration) / breakdown.count;
      breakdown.cacheHitRate = (breakdown.cacheHitRate * (breakdown.count - 1) + (metric.cacheHit ? 1 : 0)) / breakdown.count;
    }

    return {
      averageDuration: totalDuration / totalOperations,
      cacheHitRate: cacheHits / totalOperations,
      parallelizationRate: parallelized / totalOperations,
      totalOperations,
      operationBreakdown
    };
  }

  /**
   * Clear old metrics
   */
  clearOldMetrics(olderThan: Date): void {
    this.metrics = this.metrics.filter(m => m.timestamp >= olderThan);
  }

  /**
   * Reset all metrics and cache
   */
  async reset(): Promise<void> {
    this.metrics = [];
    this.operationTimings.clear();
    this.cacheHitRates.clear();
    
    // Clear all cache keys with our prefix
    try {
      const pattern = `${this.cacheConfig.keyPrefix}*`;
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (error) {
      logger.error('Failed to clear cache:', error);
    }
  }

  // Private helper methods

  private recordMetric(metric: PerformanceMetrics): void {
    this.metrics.push(metric);
    
    // Keep only last 10000 metrics
    if (this.metrics.length > 10000) {
      this.metrics = this.metrics.slice(-10000);
    }

    // Update operation timings
    if (!this.operationTimings.has(metric.operationName)) {
      this.operationTimings.set(metric.operationName, []);
    }
    this.operationTimings.get(metric.operationName)!.push(metric.duration);

    // Emit metric event
    this.emit('metric', metric);
  }

  private recordCacheHit(operation: string, hit: boolean): void {
    if (!this.cacheHitRates.has(operation)) {
      this.cacheHitRates.set(operation, { hits: 0, misses: 0 });
    }

    const stats = this.cacheHitRates.get(operation)!;
    if (hit) {
      stats.hits++;
    } else {
      stats.misses++;
    }
  }

  private generateCacheKey(stage: ProcessingStage, content: any): string {
    // Generate deterministic cache key from content
    const contentStr = typeof content === 'string' ? content : JSON.stringify(content);
    const hash = this.simpleHash(contentStr);
    return `${stage.toLowerCase()}-${hash}`;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36);
  }

  private supportsStreaming(stage: ProcessingStage): boolean {
    // Only certain stages benefit from streaming
    return ['DRAFT', 'POLISH'].includes(stage);
  }

  private async processWithStreaming<T>(
    content: any,
    processor: (content: any) => Promise<T>
  ): Promise<T> {
    // This would implement streaming for supported operations
    // For now, just execute normally
    return processor(content);
  }
}

// Export singleton instance
export const performanceOptimizer = new PerformanceOptimizationService();
