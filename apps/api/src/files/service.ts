// File service for handling file operations
import { PrismaClient } from '@prisma/client';
import { fileStorage, type SignedUrl } from './storage.js';
import { validateFileType, validateFileSize } from './validation.js';

export interface FileUploadResult {
  id: string;
  filename: string;
  originalName: string;
  filepath: string;
  mimetype: string;
  size: number;
  signedUrl: SignedUrl;
  createdAt: Date;
}

export interface FileDownloadInfo {
  filename: string;
  mimetype: string;
  size: number;
  data: Buffer;
}

export class FileService {
  constructor(private prisma: PrismaClient) {}

  // Upload and store file
  async uploadFile(
    file: Express.Multer.File,
    userId: string,
    orgId: string,
    taskId?: string,
    description?: string
  ): Promise<FileUploadResult> {
    // Validate file
    if (!validateFileType(file.mimetype, file.originalname)) {
      throw new Error('Invalid file type');
    }
    
    if (!validateFileSize(file.size)) {
      throw new Error('Invalid file size');
    }
    
    // If taskId provided, verify task exists and user has access
    if (taskId) {
      const task = await this.prisma.task.findFirst({
        where: {
          id: taskId,
          list: {
            board: {
              project: {
                orgId
              }
            }
          }
        }
      });
      
      if (!task) {
        throw new Error('Task not found or access denied');
      }
    }
    
    try {
      // Store file in filesystem
      const storedFile = await fileStorage.storeFile(file);
      
      // Create database record
      const attachment = await this.prisma.attachment.create({
        data: {
          filename: storedFile.filename,
          originalName: storedFile.originalName,
          filepath: storedFile.filepath,
          mimetype: storedFile.mimetype,
          size: storedFile.size,
          uploadedBy: userId,
          taskId: taskId || undefined,
          description: description || undefined,
        }
      });
      
      // Generate signed URL
      const signedUrl = fileStorage.generateSignedUrl(storedFile.filepath);
      
      return {
        id: attachment.id,
        filename: attachment.filename,
        originalName: attachment.originalName,
        filepath: attachment.filepath,
        mimetype: attachment.mimetype,
        size: attachment.size,
        signedUrl,
        createdAt: attachment.createdAt
      };
    } catch (error) {
      // Clean up file if database operation failed
      try {
        await fileStorage.deleteFile(file.path);
      } catch {
        // Ignore cleanup errors
      }
      throw error;
    }
  }

  // Get file for download
  async getFileForDownload(
    token: string,
    userId: string,
    orgId: string
  ): Promise<FileDownloadInfo> {
    // Verify signed URL
    const filepath = fileStorage.verifySignedUrl(token);
    if (!filepath) {
      throw new Error('Invalid or expired download link');
    }
    
    // Get attachment record
    const attachment = await this.prisma.attachment.findFirst({
      where: {
        filepath,
        OR: [
          // File attached to a task - check task access
          {
            task: {
              list: {
                board: {
                  project: {
                    orgId
                  }
                }
              }
            }
          },
          // Unattached file - check uploader
          {
            AND: [
              { taskId: null },
              { uploadedBy: userId }
            ]
          }
        ]
      }
    });
    
    if (!attachment) {
      throw new Error('File not found or access denied');
    }
    
    // Get file data
    const data = await fileStorage.getFile(filepath);
    
    return {
      filename: attachment.originalName,
      mimetype: attachment.mimetype,
      size: attachment.size,
      data
    };
  }

  // Get attachment by ID
  async getAttachment(
    attachmentId: string,
    userId: string,
    orgId: string
  ): Promise<FileUploadResult | null> {
    const attachment = await this.prisma.attachment.findFirst({
      where: {
        id: attachmentId,
        OR: [
          // File attached to a task - check task access
          {
            task: {
              list: {
                board: {
                  project: {
                    orgId
                  }
                }
              }
            }
          },
          // Unattached file - check uploader
          {
            AND: [
              { taskId: null },
              { uploadedBy: userId }
            ]
          }
        ]
      }
    });
    
    if (!attachment) {
      return null;
    }
    
    const signedUrl = fileStorage.generateSignedUrl(attachment.filepath);
    
    return {
      id: attachment.id,
      filename: attachment.filename,
      originalName: attachment.originalName,
      filepath: attachment.filepath,
      mimetype: attachment.mimetype,
      size: attachment.size,
      signedUrl,
      createdAt: attachment.createdAt
    };
  }

  // List attachments for a task
  async getTaskAttachments(
    taskId: string,
    _userId: string,
    orgId: string
  ): Promise<FileUploadResult[]> {
    // Verify task access
    const task = await this.prisma.task.findFirst({
      where: {
        id: taskId,
        list: {
          board: {
            project: {
              orgId
            }
          }
        }
      }
    });
    
    if (!task) {
      throw new Error('Task not found or access denied');
    }
    
    const attachments = await this.prisma.attachment.findMany({
      where: { taskId },
      orderBy: { createdAt: 'desc' }
    });
    
    return attachments.map(attachment => ({
      id: attachment.id,
      filename: attachment.filename,
      originalName: attachment.originalName,
      filepath: attachment.filepath,
      mimetype: attachment.mimetype,
      size: attachment.size,
      signedUrl: fileStorage.generateSignedUrl(attachment.filepath),
      createdAt: attachment.createdAt
    }));
  }

  // Delete attachment
  async deleteAttachment(
    attachmentId: string,
    userId: string,
    orgId: string
  ): Promise<void> {
    const attachment = await this.prisma.attachment.findFirst({
      where: {
        id: attachmentId,
        OR: [
          // File attached to a task - check task access
          {
            task: {
              list: {
                board: {
                  project: {
                    orgId
                  }
                }
              }
            }
          },
          // Unattached file - check uploader
          {
            AND: [
              { taskId: null },
              { uploadedBy: userId }
            ]
          }
        ]
      }
    });
    
    if (!attachment) {
      throw new Error('Attachment not found or access denied');
    }
    
    // Delete from database
    await this.prisma.attachment.delete({
      where: { id: attachmentId }
    });
    
    // Delete from filesystem
    await fileStorage.deleteFile(attachment.filepath);
  }

  // Update attachment metadata
  async updateAttachment(
    attachmentId: string,
    userId: string,
    orgId: string,
    updates: { description?: string }
  ): Promise<FileUploadResult> {
    const attachment = await this.prisma.attachment.findFirst({
      where: {
        id: attachmentId,
        OR: [
          // File attached to a task - check task access
          {
            task: {
              list: {
                board: {
                  project: {
                    orgId
                  }
                }
              }
            }
          },
          // Unattached file - check uploader
          {
            AND: [
              { taskId: null },
              { uploadedBy: userId }
            ]
          }
        ]
      }
    });
    
    if (!attachment) {
      throw new Error('Attachment not found or access denied');
    }
    
    const updated = await this.prisma.attachment.update({
      where: { id: attachmentId },
      data: {
        description: updates.description
      }
    });
    
    const signedUrl = fileStorage.generateSignedUrl(updated.filepath);
    
    return {
      id: updated.id,
      filename: updated.filename,
      originalName: updated.originalName,
      filepath: updated.filepath,
      mimetype: updated.mimetype,
      size: updated.size,
      signedUrl,
      createdAt: updated.createdAt
    };
  }

  // Cleanup orphaned files
  async cleanupOrphanedFiles(): Promise<number> {
    // Get all file paths from database
    const attachments = await this.prisma.attachment.findMany({
      select: { filepath: true }
    });
    
    const referencedFiles = attachments.map(a => a.filepath);
    
    // Clean up files not in database
    return await fileStorage.cleanupOrphanedFiles(referencedFiles);
  }

  // Get storage statistics
  async getStorageStats(orgId: string): Promise<{
    totalFiles: number;
    totalSize: number;
    orgFiles: number;
    orgSize: number;
  }> {
    // Get overall storage stats
    const storageStats = await fileStorage.getStorageStats();
    
    // Get organization-specific stats
    const orgAttachments = await this.prisma.attachment.findMany({
      where: {
        OR: [
          {
            task: {
              list: {
                board: {
                  project: {
                    orgId
                  }
                }
              }
            }
          },
          {
            AND: [
              { taskId: null },
              // For unattached files, we'd need to track orgId separately
              // For now, include all unattached files
            ]
          }
        ]
      },
      select: { size: true }
    });
    
    const orgSize = orgAttachments.reduce((sum, att) => sum + att.size, 0);
    
    return {
      totalFiles: storageStats.totalFiles,
      totalSize: storageStats.totalSize,
      orgFiles: orgAttachments.length,
      orgSize
    };
  }
}
