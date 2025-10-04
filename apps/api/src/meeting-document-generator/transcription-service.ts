// Meeting Document Generator - Speech-to-Text Transcription Service
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import type { 
  TranscriptionResult, 
  SpeakerSegment 
} from '../../packages/types/src/meeting-document-generator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface TranscriptionConfig {
  provider: 'azure' | 'google' | 'openai' | 'mock';
  apiKey?: string;
  region?: string;
  language?: string;
  enableSpeakerDiarization?: boolean;
  enableTimestamps?: boolean;
  maxSpeakers?: number;
}

export interface TranscriptionJob {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  result?: TranscriptionResult;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export class TranscriptionService {
  private config: TranscriptionConfig;
  private jobs: Map<string, TranscriptionJob> = new Map();

  constructor(config: TranscriptionConfig) {
    this.config = config;
  }

  // Start transcription job
  async startTranscription(
    filePath: string, 
    mimeType: string, 
    originalName: string
  ): Promise<string> {
    const jobId = this.generateJobId();
    
    const job: TranscriptionJob = {
      id: jobId,
      status: 'pending',
      progress: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    this.jobs.set(jobId, job);
    
    // Start processing asynchronously
    this.processTranscription(jobId, filePath, mimeType, originalName)
      .catch(error => {
        const job = this.jobs.get(jobId);
        if (job) {
          job.status = 'failed';
          job.error = error.message;
          job.updatedAt = new Date();
        }
      });
    
    return jobId;
  }

  // Get transcription job status
  getJobStatus(jobId: string): TranscriptionJob | null {
    return this.jobs.get(jobId) || null;
  }

  // Process transcription
  private async processTranscription(
    jobId: string,
    filePath: string,
    mimeType: string,
    originalName: string
  ): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) return;

    try {
      job.status = 'processing';
      job.progress = 10;
      job.updatedAt = new Date();

      // Validate audio file
      if (!this.isAudioFile(mimeType)) {
        throw new Error(`Unsupported audio format: ${mimeType}`);
      }

      // Get file stats
      const stats = await fs.stat(filePath);
      const fileSizeInMB = stats.size / (1024 * 1024);
      
      job.progress = 20;
      job.updatedAt = new Date();

      // Estimate duration (rough estimate: 1MB ≈ 1 minute of audio)
      const estimatedDuration = Math.round(fileSizeInMB * 60);

      let result: TranscriptionResult;

      switch (this.config.provider) {
        case 'azure':
          result = await this.transcribeWithAzure(filePath, estimatedDuration, job);
          break;
        case 'google':
          result = await this.transcribeWithGoogle(filePath, estimatedDuration, job);
          break;
        case 'openai':
          result = await this.transcribeWithOpenAI(filePath, estimatedDuration, job);
          break;
        case 'mock':
        default:
          result = await this.transcribeWithMock(filePath, estimatedDuration, job);
          break;
      }

      job.status = 'completed';
      job.progress = 100;
      job.result = result;
      job.updatedAt = new Date();

    } catch (error: any) {
      job.status = 'failed';
      job.error = error.message;
      job.updatedAt = new Date();
      throw error;
    }
  }

  // Azure Speech Services transcription
  private async transcribeWithAzure(
    filePath: string, 
    estimatedDuration: number, 
    job: TranscriptionJob
  ): Promise<TranscriptionResult> {
    // This would integrate with Azure Speech Services
    // For now, implementing a mock that simulates the API
    
    if (!this.config.apiKey) {
      throw new Error('Azure Speech Services API key not configured');
    }

    // Simulate API call delay
    await this.simulateProcessingDelay(estimatedDuration, job, 30, 90);

    // Mock Azure response
    const mockResult = await this.generateMockTranscription(filePath, estimatedDuration);
    
    return {
      ...mockResult,
      language: this.config.language || 'en-US'
    };
  }

  // Google Speech-to-Text transcription
  private async transcribeWithGoogle(
    filePath: string, 
    estimatedDuration: number, 
    job: TranscriptionJob
  ): Promise<TranscriptionResult> {
    // This would integrate with Google Speech-to-Text API
    // For now, implementing a mock that simulates the API
    
    if (!this.config.apiKey) {
      throw new Error('Google Speech-to-Text API key not configured');
    }

    // Simulate API call delay
    await this.simulateProcessingDelay(estimatedDuration, job, 30, 90);

    // Mock Google response
    const mockResult = await this.generateMockTranscription(filePath, estimatedDuration);
    
    return {
      ...mockResult,
      language: this.config.language || 'en-US'
    };
  }

  // OpenAI Whisper transcription
  private async transcribeWithOpenAI(
    filePath: string, 
    estimatedDuration: number, 
    job: TranscriptionJob
  ): Promise<TranscriptionResult> {
    // This would integrate with OpenAI Whisper API
    // For now, implementing a mock that simulates the API
    
    if (!this.config.apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    // Simulate API call delay
    await this.simulateProcessingDelay(estimatedDuration, job, 40, 80);

    // Mock OpenAI response
    const mockResult = await this.generateMockTranscription(filePath, estimatedDuration);
    
    return {
      ...mockResult,
      language: this.config.language || 'en'
    };
  }

  // Mock transcription for development/testing
  private async transcribeWithMock(
    filePath: string, 
    estimatedDuration: number, 
    job: TranscriptionJob
  ): Promise<TranscriptionResult> {
    // Simulate processing delay
    await this.simulateProcessingDelay(estimatedDuration, job, 50, 90);

    return await this.generateMockTranscription(filePath, estimatedDuration);
  }

  // Generate mock transcription result
  private async generateMockTranscription(
    filePath: string, 
    estimatedDuration: number
  ): Promise<TranscriptionResult> {
    const filename = path.basename(filePath);
    
    // Generate realistic mock transcript
    const mockTranscript = this.generateMockTranscriptText(filename, estimatedDuration);
    const speakers = this.generateMockSpeakers(mockTranscript, estimatedDuration);
    
    return {
      text: mockTranscript,
      speakers,
      confidence: 0.85 + Math.random() * 0.1, // 0.85-0.95
      duration: estimatedDuration,
      language: this.config.language || 'en-US'
    };
  }

  // Generate mock transcript text
  private generateMockTranscriptText(filename: string, duration: number): string {
    const topics = [
      'project requirements', 'system architecture', 'user interface design',
      'database schema', 'API endpoints', 'security considerations',
      'performance optimization', 'testing strategy', 'deployment process',
      'timeline and milestones', 'resource allocation', 'risk assessment'
    ];

    const speakers = ['John', 'Sarah', 'Mike', 'Lisa'];
    const segments: string[] = [];

    // Generate segments based on duration (roughly 150 words per minute)
    const totalWords = Math.round(duration * 2.5);
    let wordsGenerated = 0;

    while (wordsGenerated < totalWords) {
      const speaker = speakers[Math.floor(Math.random() * speakers.length)];
      const topic = topics[Math.floor(Math.random() * topics.length)];
      
      const segmentLength = 20 + Math.floor(Math.random() * 40); // 20-60 words
      const segment = this.generateMockSegment(speaker, topic, segmentLength);
      
      segments.push(segment);
      wordsGenerated += segmentLength;
    }

    return segments.join('\n\n');
  }

  // Generate mock segment
  private generateMockSegment(speaker: string, topic: string, wordCount: number): string {
    const templates = [
      `${speaker}: I think we need to focus on ${topic}. This is crucial for the project success.`,
      `${speaker}: Regarding ${topic}, we should consider the implications and make sure we have proper coverage.`,
      `${speaker}: Let's discuss ${topic} in more detail. I have some concerns about the current approach.`,
      `${speaker}: The ${topic} looks good, but we might want to review it once more before finalizing.`,
      `${speaker}: I agree with the approach for ${topic}. We should document this decision properly.`
    ];

    const template = templates[Math.floor(Math.random() * templates.length)];
    
    // Extend to reach word count
    const words = template.split(' ');
    while (words.length < wordCount) {
      const extensions = [
        'We need to ensure quality and maintainability.',
        'This aligns with our overall strategy and goals.',
        'Let me know if you have any questions or concerns.',
        'We should also consider the long-term implications.',
        'I think this approach will work well for our use case.'
      ];
      const extension = extensions[Math.floor(Math.random() * extensions.length)];
      words.push(...extension.split(' '));
    }

    return words.slice(0, wordCount).join(' ');
  }

  // Generate mock speaker segments
  private generateMockSpeakers(transcript: string, duration: number): SpeakerSegment[] {
    const lines = transcript.split('\n').filter(line => line.trim());
    const segments: SpeakerSegment[] = [];
    let currentTime = 0;

    for (const line of lines) {
      const speakerMatch = line.match(/^([^:]+):\s*(.+)$/);
      if (speakerMatch) {
        const speaker = speakerMatch[1];
        const text = speakerMatch[2];
        const segmentDuration = Math.round((text.split(' ').length / 2.5) * 60); // ~150 words per minute
        
        segments.push({
          speaker,
          startTime: currentTime,
          endTime: currentTime + segmentDuration,
          text,
          confidence: 0.8 + Math.random() * 0.15 // 0.8-0.95
        });

        currentTime += segmentDuration + Math.floor(Math.random() * 5); // Add small gaps
      }
    }

    return segments;
  }

  // Simulate processing delay with progress updates
  private async simulateProcessingDelay(
    duration: number, 
    job: TranscriptionJob, 
    startProgress: number, 
    endProgress: number
  ): Promise<void> {
    const steps = 5;
    const stepDelay = Math.max(500, duration * 10); // Minimum 500ms per step
    const progressIncrement = (endProgress - startProgress) / steps;

    for (let i = 0; i < steps; i++) {
      await new Promise(resolve => setTimeout(resolve, stepDelay));
      job.progress = Math.round(startProgress + (progressIncrement * (i + 1)));
      job.updatedAt = new Date();
    }
  }

  // Check if file is audio
  private isAudioFile(mimeType: string): boolean {
    const audioTypes = [
      'audio/mpeg',      // mp3
      'audio/wav',       // wav
      'audio/x-wav',     // wav (alternative)
      'audio/mp4',       // m4a
      'audio/x-m4a',     // m4a (alternative)
      'audio/webm',      // webm audio
      'video/mp4',       // mp4 (for audio extraction)
      'video/webm',      // webm video (for audio extraction)
      'audio/ogg',       // ogg
      'audio/flac',      // flac
      'audio/aac'        // aac
    ];

    return audioTypes.includes(mimeType);
  }

  // Generate unique job ID
  private generateJobId(): string {
    return `transcription_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  // Get supported audio formats
  getSupportedAudioFormats(): string[] {
    return [
      'audio/mpeg',      // mp3
      'audio/wav',       // wav
      'audio/x-wav',     // wav (alternative)
      'audio/mp4',       // m4a
      'audio/x-m4a',     // m4a (alternative)
      'audio/webm',      // webm audio
      'video/mp4',       // mp4 (for audio extraction)
      'video/webm',      // webm video (for audio extraction)
      'audio/ogg',       // ogg
      'audio/flac',      // flac
      'audio/aac'        // aac
    ];
  }

  // Clean up completed jobs (call periodically)
  cleanupCompletedJobs(maxAge: number = 24 * 60 * 60 * 1000): number {
    let cleaned = 0;
    const now = Date.now();

    for (const [jobId, job] of this.jobs.entries()) {
      if (job.status === 'completed' || job.status === 'failed') {
        if (now - job.updatedAt.getTime() > maxAge) {
          this.jobs.delete(jobId);
          cleaned++;
        }
      }
    }

    return cleaned;
  }

  // Get job statistics
  getJobStatistics(): {
    total: number;
    pending: number;
    processing: number;
    completed: number;
    failed: number;
  } {
    const stats = {
      total: this.jobs.size,
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0
    };

    for (const job of this.jobs.values()) {
      stats[job.status]++;
    }

    return stats;
  }
}