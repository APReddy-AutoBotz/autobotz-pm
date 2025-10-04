// File storage utilities for local file system
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { FILE_CONFIG, generateDatePath, generateUniqueFilename } from './config.js';

export interface StoredFile {
  filename: string;
  originalName: string;
  filepath: string;
  mimetype: string;
  size: number;
  uploadDate: Date;
}

export interface SignedUrl {
  url: string;
  expiresAt: Date;
}

// In-memory store for signed URLs (in production, use Redis or database)
const signedUrlStore = new Map<string, { filepath: string; expiresAt: Date }>();

export class FileStorage {
  private uploadsPath: string;
  private tempPath: string;

  constructor() {
    this.uploadsPath = path.join(FILE_CONFIG.STORAGE_PATH, FILE_CONFIG.UPLOADS_DIR);
    this.tempPath = path.join(FILE_CONFIG.STORAGE_PATH, FILE_CONFIG.TEMP_DIR);
  }

  // Initialize storage directories
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.uploadsPath, { recursive: true });
      await fs.mkdir(this.tempPath, { recursive: true });
      console.log('📁 File storage initialized');
    } catch (error) {
      console.error('❌ Failed to initialize file storage:', error);
      throw error;
    }
  }

  // Store uploaded file with organized directory structure
  async storeFile(file: Express.Multer.File): Promise<StoredFile> {
    const datePath = generateDatePath();
    const filename = generateUniqueFilename(file.originalname);
    const relativePath = path.join(datePath, filename);
    const fullPath = path.join(this.uploadsPath, relativePath);
    
    // Ensure directory exists
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    
    // Move file from temp to permanent location
    await fs.rename(file.path, fullPath);
    
    return {
      filename,
      originalName: file.originalname,
      filepath: relativePath,
      mimetype: file.mimetype,
      size: file.size,
      uploadDate: new Date()
    };
  }

  // Generate signed URL for secure file access
  generateSignedUrl(filepath: string): SignedUrl {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + FILE_CONFIG.SIGNED_URL_EXPIRY);
    
    // Store the mapping
    signedUrlStore.set(token, { filepath, expiresAt });
    
    // Clean up expired tokens periodically
    this.cleanupExpiredTokens();
    
    return {
      url: `/files/download/${token}`,
      expiresAt
    };
  }

  // Verify and get filepath from signed URL token
  verifySignedUrl(token: string): string | null {
    const entry = signedUrlStore.get(token);
    
    if (!entry || entry.expiresAt < new Date()) {
      signedUrlStore.delete(token);
      return null;
    }
    
    return entry.filepath;
  }

  // Get file from storage
  async getFile(filepath: string): Promise<Buffer> {
    const fullPath = path.join(this.uploadsPath, filepath);
    
    try {
      await fs.access(fullPath);
      return await fs.readFile(fullPath);
    } catch (error) {
      throw new Error(`File not found: ${filepath}`);
    }
  }

  // Check if file exists
  async fileExists(filepath: string): Promise<boolean> {
    const fullPath = path.join(this.uploadsPath, filepath);
    
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  // Delete file from storage
  async deleteFile(filepath: string): Promise<void> {
    const fullPath = path.join(this.uploadsPath, filepath);
    
    try {
      await fs.unlink(fullPath);
      
      // Try to remove empty directories
      const dir = path.dirname(fullPath);
      try {
        await fs.rmdir(dir);
      } catch {
        // Directory not empty, ignore
      }
    } catch (error) {
      console.warn(`Failed to delete file ${filepath}:`, error);
    }
  }

  // Clean up orphaned files (files not referenced in database)
  async cleanupOrphanedFiles(referencedFiles: string[]): Promise<number> {
    let deletedCount = 0;
    
    try {
      const allFiles = await this.getAllFiles();
      const orphanedFiles = allFiles.filter(file => !referencedFiles.includes(file));
      
      for (const filepath of orphanedFiles) {
        await this.deleteFile(filepath);
        deletedCount++;
      }
      
      console.log(`🧹 Cleaned up ${deletedCount} orphaned files`);
    } catch (error) {
      console.error('Failed to cleanup orphaned files:', error);
    }
    
    return deletedCount;
  }

  // Get all files in storage (for cleanup purposes)
  private async getAllFiles(dir: string = this.uploadsPath, basePath: string = ''): Promise<string[]> {
    const files: string[] = [];
    
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relativePath = path.join(basePath, entry.name);
        
        if (entry.isDirectory()) {
          const subFiles = await this.getAllFiles(fullPath, relativePath);
          files.push(...subFiles);
        } else {
          files.push(relativePath);
        }
      }
    } catch (error) {
      console.warn(`Failed to read directory ${dir}:`, error);
    }
    
    return files;
  }

  // Clean up expired signed URL tokens
  private cleanupExpiredTokens(): void {
    const now = new Date();
    
    for (const [token, entry] of signedUrlStore.entries()) {
      if (entry.expiresAt < now) {
        signedUrlStore.delete(token);
      }
    }
  }

  // Get storage statistics
  async getStorageStats(): Promise<{ totalFiles: number; totalSize: number }> {
    let totalFiles = 0;
    let totalSize = 0;
    
    try {
      const files = await this.getAllFiles();
      totalFiles = files.length;
      
      for (const filepath of files) {
        try {
          const fullPath = path.join(this.uploadsPath, filepath);
          const stats = await fs.stat(fullPath);
          totalSize += stats.size;
        } catch {
          // File might have been deleted, ignore
        }
      }
    } catch (error) {
      console.error('Failed to get storage stats:', error);
    }
    
    return { totalFiles, totalSize };
  }
}

// Singleton instance
export const fileStorage = new FileStorage();
