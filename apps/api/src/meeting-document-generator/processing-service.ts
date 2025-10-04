// Meeting Document Generator - Main Processing Service
import { PrismaClient } from '@prisma/client';
import { db } from '../lib/db.js';
import { FileUploadService } from './file-upload-service.js';
import { DocumentParserService } from './document-parser-service.js';
import { TranscriptionService, TranscriptionConfig } from './transcription-service.js';
import { fileStorage } from './file-upload-storage.js';
import { getFileCategory } from './file-upload-utils.js';
import type { 
  ProcessingJob,
  ProcessingStatus,
  ProcessingStage
} from '../../packages/types/src/meeting-document-generator.js';

export interface ProcessingServiceConfig {
  transcription: TranscriptionConfig;
}

export class ProcessingService {
  private prisma: PrismaClient;
  private fileUploadService: FileUploadService;
  private documentParser: DocumentParserService;
  private transcriptionService: TranscriptionService;

  constructor(config: ProcessingServiceConfig) {
    this.prisma = db;
    this.fileUploadService = new FileUploadService();
    this.documentParser = new DocumentParserService();
    this.transcriptionService = new TranscriptionService(config.transcription);
  }

  // Start processing uploaded files
  async startProcessing(uploadId: string, userId: string, orgId: string): Promise<string> {
    // Get upload batch
    const batch = await this.prisma.uploadBatch.findFirst({
      where: {
        id: uploadId,
        userId,
        orgId
      },
      include: {
        files: true
      }
    });

    if (!batch) {
      throw new Error('Upload batch not found or access denied');
    }

    // Create processing job
    const processingJob = await this.prisma.processingJob.create({
      data: {
        id: this.generateJobId(),
        type: 'FILE_PROCESSING',
        status: 'PENDING',
        progress: 0,
        inputData: JSON.stringify({
          uploadId,
          fileIds: batch.files.map(f => f.id)
        }),
        orgId,
        createdBy: userId,
        estimatedTime: this.calculateEstimatedProcessingTime(batch.files),
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });

    // Start processing asynchronously
    this.processFiles(processingJob.id, batch.files)
      .catch(error => {
        console.error(`Processing job ${processingJob.id} failed:`, error);
        this.updateJobStatus(processingJob.id, 'FAILED', 100, error.message);
      });

    return processingJob.id;
  }

  // Get processing job status
  async getProcessingStatus(jobId: string, userId: string, orgId: string): Promise<ProcessingJob | null> {
    const job = await this.prisma.processingJob.findFirst({
      where: {
        id: jobId,
        createdBy: userId,
        orgId
      }
    });

    if (!job) {
      return null;
    }

    return {
      id: job.id,
      type: job.type as any,
      status: job.status as ProcessingStatus,
      progress: job.progress,
      inputData: job.inputData,
      outputData: job.outputData || undefined,
      error: job.error || undefined,
      estimatedTime: job.estimatedTime || undefined,
      actualTime: job.actualTime || undefined,
      orgId: job.orgId,
      createdBy: job.createdBy,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      completedAt: job.completedAt || undefined
    };
  }

  // Process files
  private async processFiles(jobId: string, files: any[]): Promise<void> {
    const startTime = Date.now();
    
    try {
      await this.updateJobStatus(jobId, 'PROCESSING', 5);

      const results: any[] = [];
      const totalFiles = files.length;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const progress = Math.round(((i + 1) / totalFiles) * 90) + 5; // 5-95%

        try {
          // Update file status
          await this.fileUploadService.updateFileProcessingStatus(file.id, 'PROCESSING');

          // Process based on file type
          const category = getFileCategory(file.mimeType);
          let result: any;

          switch (category) {
            case 'text':
            case 'document':
              result = await this.processDocument(file);
              break;
            case 'audio':
              result = await this.processAudio(file);
              break;
            default:
              throw new Error(`Unsupported file category: ${category}`);
          }

          results.push({
            fileId: file.id,
            category,
            success: true,
            result
          });

          // Update file status
          await this.fileUploadService.updateFileProcessingStatus(file.id, 'COMPLETED');

        } catch (error: any) {
          console.error(`Failed to process file ${file.id}:`, error);
          
          results.push({
            fileId: file.id,
            category: getFileCategory(file.mimeType),
            success: false,
            error: error.message
          });

          // Update file status
          await this.fileUploadService.updateFileProcessingStatus(
            file.id, 
            'FAILED', 
            error.message
          );
        }

        await this.updateJobStatus(jobId, 'PROCESSING', progress);
      }

      // Complete processing
      const actualTime = Math.round((Date.now() - startTime) / 1000);
      
      await this.prisma.processingJob.update({
        where: { id: jobId },
        data: {
          status: 'COMPLETED',
          progress: 100,
          outputData: JSON.stringify({
            processedFiles: results.length,
            successfulFiles: results.filter(r => r.success).length,
            failedFiles: results.filter(r => !r.success).length,
            results
          }),
          actualTime,
          completedAt: new Date(),
          updatedAt: new Date()
        }
      });

    } catch (error: any) {
      const actualTime = Math.round((Date.now() - startTime) / 1000);
      
      await this.prisma.processingJob.update({
        where: { id: jobId },
        data: {
          status: 'FAILED',
          error: error.message,
          actualTime,
          updatedAt: new Date()
        }
      });

      throw error;
    }
  }

  // Process document file
  private async processDocument(file: any): Promise<any> {
    const filePath = fileStorage.getAbsolutePath(file.filepath);
    
    const result = await this.documentParser.parseDocument(
      filePath,
      file.mimeType,
      file.originalName
    );

    // Store parsed content in database
    await this.prisma.meetingFile.update({
      where: { id: file.id },
      data: {
        processingStatus: 'COMPLETED',
        updatedAt: new Date()
      }
    });

    return {
      type: 'document',
      extractedText: result.text,
      metadata: result.metadata,
      sections: result.sections,
      error: result.error
    };
  }

  // Process audio file
  private async processAudio(file: any): Promise<any> {
    const filePath = fileStorage.getAbsolutePath(file.filepath);
    
    // Start transcription
    const transcriptionJobId = await this.transcriptionService.startTranscription(
      filePath,
      file.mimeType,
      file.originalName
    );

    // Wait for transcription to complete
    let transcriptionJob = this.transcriptionService.getJobStatus(transcriptionJobId);
    
    while (transcriptionJob && (transcriptionJob.status === 'pending' || transcriptionJob.status === 'processing')) {
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
      transcriptionJob = this.transcriptionService.getJobStatus(transcriptionJobId);
    }

    if (!transcriptionJob || transcriptionJob.status === 'failed') {
      throw new Error(transcriptionJob?.error || 'Transcription failed');
    }

    // Store transcription result
    await this.prisma.meetingFile.update({
      where: { id: file.id },
      data: {
        processingStatus: 'COMPLETED',
        updatedAt: new Date()
      }
    });

    return {
      type: 'audio',
      transcription: transcriptionJob.result,
      transcriptionJobId
    };
  }

  // Update job status
  private async updateJobStatus(
    jobId: string, 
    status: ProcessingStatus, 
    progress: number, 
    error?: string
  ): Promise<void> {
    await this.prisma.processingJob.update({
      where: { id: jobId },
      data: {
        status,
        progress,
        error: error || null,
        updatedAt: new Date()
      }
    });
  }

  // Calculate estimated processing time
  private calculateEstimatedProcessingTime(files: any[]): number {
    let totalTime = 0;

    for (const file of files) {
      const category = getFileCategory(file.mimeType);
      const sizeInMB = file.size / (1024 * 1024);

      switch (category) {
        case 'text':
          totalTime += Math.max(1, sizeInMB * 1);
          break;
        case 'document':
          totalTime += Math.max(2, sizeInMB * 5);
          break;
        case 'audio':
          totalTime += Math.max(10, sizeInMB * 15); // Transcription is slow
          break;
        default:
          totalTime += Math.max(2, sizeInMB * 3);
          break;
      }
    }

    // Add base overhead
    totalTime += 10;

    return Math.round(totalTime);
  }

  // Generate unique job ID
  private generateJobId(): string {
    return `proc_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  // Cancel processing job
  async cancelProcessing(jobId: string, userId: string, orgId: string): Promise<boolean> {
    const job = await this.prisma.processingJob.findFirst({
      where: {
        id: jobId,
        createdBy: userId,
        orgId
      }
    });

    if (!job) {
      return false;
    }

    // Can only cancel jobs that are pending or processing
    if (job.status !== 'PENDING' && job.status !== 'PROCESSING') {
      return false;
    }

    // Update job status to failed with cancellation message
    await this.prisma.processingJob.update({
      where: { id: jobId },
      data: {
        status: 'FAILED',
        error: 'Job cancelled by user',
        updatedAt: new Date(),
        completedAt: new Date()
      }
    });

    return true;
  }

  // Get processing statistics
  async getProcessingStatistics(orgId: string): Promise<{
    totalJobs: number;
    completedJobs: number;
    failedJobs: number;
    averageProcessingTime: number;
    totalFilesProcessed: number;
  }> {
    const jobs = await this.prisma.processingJob.findMany({
      where: { orgId },
      select: {
        status: true,
        actualTime: true,
        outputData: true
      }
    });

    const completedJobs = jobs.filter(j => j.status === 'COMPLETED');
    const failedJobs = jobs.filter(j => j.status === 'FAILED');
    
    const totalProcessingTime = completedJobs
      .filter(j => j.actualTime)
      .reduce((sum, j) => sum + (j.actualTime || 0), 0);
    
    const averageProcessingTime = completedJobs.length > 0 
      ? Math.round(totalProcessingTime / completedJobs.length)
      : 0;

    const totalFilesProcessed = completedJobs
      .map(j => {
        try {
          const output = JSON.parse(j.outputData || '{}');
          return output.processedFiles || 0;
        } catch {
          return 0;
        }
      })
      .reduce((sum, count) => sum + count, 0);

    return {
      totalJobs: jobs.length,
      completedJobs: completedJobs.length,
      failedJobs: failedJobs.length,
      averageProcessingTime,
      totalFilesProcessed
    };
  }
}