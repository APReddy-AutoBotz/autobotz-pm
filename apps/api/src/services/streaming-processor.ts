import { Response } from 'express';
import { Readable } from 'stream';

export interface StreamingOptions {
  chunkSize?: number;
  maxConcurrentChunks?: number;
  timeout?: number;
}

export interface ProcessingChunk {
  id: string;
  data: any;
  index: number;
  total: number;
}

export class StreamingProcessor {
  private readonly defaultOptions: Required<StreamingOptions> = {
    chunkSize: 1024 * 10, // 10KB chunks
    maxConcurrentChunks: 5,
    timeout: 30000 // 30 seconds
  };

  async processLargeDocument(
    documentData: any,
    processor: (chunk: any) => Promise<any>,
    res: Response,
    options: StreamingOptions = {}
  ): Promise<void> {
    const opts = { ...this.defaultOptions, ...options };
    
    try {
      // Set up SSE headers
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });

      const chunks = this.chunkData(documentData, opts.chunkSize);
      const results: any[] = [];
      let processedCount = 0;

      // Send initial progress
      this.sendSSEEvent(res, 'progress', {
        processed: 0,
        total: chunks.length,
        stage: 'starting'
      });

      // Process chunks with concurrency control
      const semaphore = new Semaphore(opts.maxConcurrentChunks);
      const promises = chunks.map(async (chunk, index) => {
        await semaphore.acquire();
        
        try {
          const result = await Promise.race([
            processor(chunk),
            this.createTimeout(opts.timeout)
          ]);
          
          results[index] = result;
          processedCount++;

          // Send progress update
          this.sendSSEEvent(res, 'progress', {
            processed: processedCount,
            total: chunks.length,
            stage: 'processing',
            chunkId: chunk.id
          });

          // Send partial result
          this.sendSSEEvent(res, 'chunk', {
            index,
            result,
            progress: (processedCount / chunks.length) * 100
          });

        } catch (error) {
          this.sendSSEEvent(res, 'error', {
            chunkId: chunk.id,
            error: error instanceof Error ? error.message : 'Processing failed'
          });
          throw error;
        } finally {
          semaphore.release();
        }
      });

      await Promise.all(promises);

      // Send final result
      this.sendSSEEvent(res, 'complete', {
        results: results.filter(r => r !== undefined),
        totalProcessed: processedCount
      });

    } catch (error) {
      this.sendSSEEvent(res, 'error', {
        message: error instanceof Error ? error.message : 'Processing failed',
        fatal: true
      });
    } finally {
      res.end();
    }
  }

  async streamDocumentGeneration(
    inputData: any,
    generator: AsyncGenerator<any, any, unknown>,
    res: Response
  ): Promise<void> {
    try {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      });

      let chunkCount = 0;
      for await (const chunk of generator) {
        this.sendSSEEvent(res, 'chunk', {
          index: chunkCount++,
          data: chunk,
          timestamp: new Date().toISOString()
        });

        // Add small delay to prevent overwhelming the client
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      this.sendSSEEvent(res, 'complete', {
        totalChunks: chunkCount,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      this.sendSSEEvent(res, 'error', {
        message: error instanceof Error ? error.message : 'Generation failed'
      });
    } finally {
      res.end();
    }
  }

  createReadableStream(data: any[], chunkSize: number = 1024): Readable {
    let index = 0;
    const chunks = this.chunkData(data, chunkSize);

    return new Readable({
      objectMode: true,
      read() {
        if (index < chunks.length) {
          this.push(chunks[index++]);
        } else {
          this.push(null); // End of stream
        }
      }
    });
  }

  private chunkData(data: any, chunkSize: number): ProcessingChunk[] {
    if (Array.isArray(data)) {
      const chunks: ProcessingChunk[] = [];
      for (let i = 0; i < data.length; i += chunkSize) {
        chunks.push({
          id: `chunk_${i}`,
          data: data.slice(i, i + chunkSize),
          index: chunks.length,
          total: Math.ceil(data.length / chunkSize)
        });
      }
      return chunks;
    }

    // For string data, split by characters or lines
    if (typeof data === 'string') {
      const chunks: ProcessingChunk[] = [];
      const lines = data.split('\n');
      
      for (let i = 0; i < lines.length; i += chunkSize) {
        chunks.push({
          id: `chunk_${i}`,
          data: lines.slice(i, i + chunkSize).join('\n'),
          index: chunks.length,
          total: Math.ceil(lines.length / chunkSize)
        });
      }
      return chunks;
    }

    // For objects, return as single chunk
    return [{
      id: 'chunk_0',
      data,
      index: 0,
      total: 1
    }];
  }

  private sendSSEEvent(res: Response, event: string, data: any): void {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  private createTimeout(ms: number): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Processing timeout')), ms);
    });
  }
}

class Semaphore {
  private permits: number;
  private waitQueue: Array<() => void> = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  async acquire(): Promise<void> {
    if (this.permits > 0) {
      this.permits--;
      return Promise.resolve();
    }

    return new Promise<void>(resolve => {
      this.waitQueue.push(resolve);
    });
  }

  release(): void {
    this.permits++;
    if (this.waitQueue.length > 0) {
      const resolve = this.waitQueue.shift()!;
      this.permits--;
      resolve();
    }
  }
}

export const streamingProcessor = new StreamingProcessor();