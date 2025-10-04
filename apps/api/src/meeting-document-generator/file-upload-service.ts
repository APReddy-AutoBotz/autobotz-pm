// Meeting Document Generator - File Upload Service
import { PrismaClient } from '@prisma/client';
import { db } from '../lib/db.js';
import { fileStorage } from './file-upload-storage.js';
import { 
  validateMeetingFileType, 
  validateFileSize,
  generateFileId,
  calculateEstimatedProcessingTime
} from './file-upload-utils.js';
import type { 
  FileUploadResult,
  UploadedFile,
  FileMetadata,
  FileContent,
  UploadProgress
} from '../../packages/types/src/meeting-document-generator.js';

export class FileUploadService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = db;
  }

  // Upload multiple files with progress tracking
  async uploadFiles(
    files: Express.Multer.File[],
    userId: string,
    orgId: string,
    projectId?: string,
    description?: string
  ): Promise<FileUploadResult> {
    const uploadId = generateFileId();
    const uploadedFiles: UploadedFile[] = [];
    const errors: string[] = [];

    // Validate project access if provided
    if (projectId) {
      const project = await this.prisma.project.findFirst({
        where: {
          id: projectId,
          orgId
        }
      });

      if (!project) {
        throw new Error('Project not found or access denied');
      }
    }

    // Process each file
    for (const file of files) {
      try {
        // Validate file type and size
        if (!validateMeetingFileType(file.mimetype, file.originalname)) {
          errors.push(`Invalid file type for ${file.originalname}. Supported types: txt, docx, pdf, audio files`);
          continue;
        }

        if (!validateFileSize(file.size)) {
          errors.push(`File ${file.originalname} exceeds maximum size limit (100MB)`);
          continue;
        }

        // Store file
        const storedFile = await fileStorage.storeFile(file);

        // Create database record
        const fileRecord = await this.prisma.meetingFile.create({
          data: {
            id: generateFileId(),
            uploadId,
            filename: storedFile.filename,
            originalName: storedFile.originalName,
            filepath: storedFile.filepath,
            mimeType: storedFile.mimetype,
            size: storedFile.size,
            uploadedBy: userId,
            orgId,
            projectId: projectId || null,
            description: description || null,
            processingStatus: 'PENDING',
            createdAt: new Date(),
            updatedAt: new Date()
          }
        });

        uploadedFiles.push({
          id: fileRecord.id,
          filename: fileRecord.filename,
          originalName: fileRecord.originalName,
          size: fileRecord.size,
          mimeType: fileRecord.mimeType,
          status: fileRecord.processingStatus as any
        });

      } catch (error: any) {
        errors.push(`Failed to upload ${file.originalname}: ${error.message}`);
        
        // Clean up file if database operation failed
        try {
          await fileStorage.deleteFile(file.path);
        } catch {
          // Ignore cleanup errors
        }
      }
    }

    // Create upload batch record
    await this.prisma.uploadBatch.create({
      data: {
        id: uploadId,
        userId,
        orgId,
        projectId: projectId || null,
        totalFiles: files.length,
        successfulFiles: uploadedFiles.length,
        failedFiles: errors.length,
        status: uploadedFiles.length > 0 ? 'COMPLETED' : 'FAILED',
        errors: errors.length > 0 ? JSON.stringify(errors) : null,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });

    const estimatedProcessingTime = calculateEstimatedProcessingTime(uploadedFiles);

    return {
      uploadId,
      files: uploadedFiles,
      status: uploadedFiles.length > 0 ? 'COMPLETED' : 'FAILED',
      estimatedProcessingTime,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  // Get upload progress
  async getUploadProgress(
    uploadId: string,
    userId: string,
    orgId: string
  ): Promise<UploadProgress | null> {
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
      return null;
    }

    const processingFiles = batch.files.filter(f => f.processingStatus === 'PROCESSING').length;
    const completedFiles = batch.files.filter(f => f.processingStatus === 'COMPLETED').length;
    const failedFiles = batch.files.filter(f => f.processingStatus === 'FAILED').length;

    const progress = batch.totalFiles > 0 
      ? Math.round(((completedFiles + failedFiles) / batch.totalFiles) * 100)
      : 100;

    return {
      uploadId,
      status: batch.status as any,
      progress,
      totalFiles: batch.totalFiles,
      completedFiles,
      processingFiles,
      failedFiles,
      errors: batch.errors ? JSON.parse(batch.errors) : [],
      createdAt: batch.createdAt,
      updatedAt: batch.updatedAt
    };
  }

  // Get files for a project
  async getProjectFiles(
    projectId: string,
    userId: string,
    orgId: string
  ): Promise<FileMetadata[]> {
    // Verify project access
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        orgId
      }
    });

    if (!project) {
      throw new Error('Project not found or access denied');
    }

    const files = await this.prisma.meetingFile.findMany({
      where: {
        projectId,
        orgId
      },
      orderBy: { createdAt: 'desc' }
    });

    return files.map(file => ({
      id: file.id,
      filename: file.filename,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      processingStatus: file.processingStatus as any,
      processingError: file.processingError || undefined,
      uploadedBy: file.uploadedBy,
      description: file.description || undefined,
      createdAt: file.createdAt,
      updatedAt: file.updatedAt
    }));
  }

  // Get file metadata
  async getFileMetadata(
    fileId: string,
    userId: string,
    orgId: string
  ): Promise<FileMetadata | null> {
    const file = await this.prisma.meetingFile.findFirst({
      where: {
        id: fileId,
        orgId
      }
    });

    if (!file) {
      return null;
    }

    return {
      id: file.id,
      filename: file.filename,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      processingStatus: file.processingStatus as any,
      processingError: file.processingError || undefined,
      uploadedBy: file.uploadedBy,
      description: file.description || undefined,
      createdAt: file.createdAt,
      updatedAt: file.updatedAt
    };
  }

  // Get file content for processing
  async getFileContent(
    fileId: string,
    userId: string,
    orgId: string
  ): Promise<FileContent | null> {
    const file = await this.prisma.meetingFile.findFirst({
      where: {
        id: fileId,
        orgId
      }
    });

    if (!file) {
      return null;
    }

    // Get file data from storage
    const data = await fileStorage.getFile(file.filepath);

    return {
      id: file.id,
      filename: file.filename,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      data,
      processingStatus: file.processingStatus as any
    };
  }

  // Delete file
  async deleteFile(
    fileId: string,
    userId: string,
    orgId: string
  ): Promise<void> {
    const file = await this.prisma.meetingFile.findFirst({
      where: {
        id: fileId,
        orgId,
        uploadedBy: userId // Only allow deletion by uploader
      }
    });

    if (!file) {
      throw new Error('File not found or access denied');
    }

    // Delete from database
    await this.prisma.meetingFile.delete({
      where: { id: fileId }
    });

    // Delete from storage
    await fileStorage.deleteFile(file.filepath);
  }

  // Update file processing status
  async updateFileProcessingStatus(
    fileId: string,
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED',
    error?: string
  ): Promise<void> {
    await this.prisma.meetingFile.update({
      where: { id: fileId },
      data: {
        processingStatus: status,
        processingError: error || null,
        updatedAt: new Date()
      }
    });
  }

  // Get storage statistics for organization
  async getStorageStats(orgId: string): Promise<{
    totalFiles: number;
    totalSize: number;
    filesByType: Record<string, number>;
    processingStatus: Record<string, number>;
  }> {
    const files = await this.prisma.meetingFile.findMany({
      where: { orgId },
      select: {
        mimeType: true,
        size: true,
        processingStatus: true
      }
    });

    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    
    const filesByType = files.reduce((acc, file) => {
      const type = file.mimeType.split('/')[0] || 'unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const processingStatus = files.reduce((acc, file) => {
      acc[file.processingStatus] = (acc[file.processingStatus] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalFiles: files.length,
      totalSize,
      filesByType,
      processingStatus
    };
  }
}