// Meeting Document Generator - File Storage Service
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateDateTimePath, generateUniqueFilename, validateFileName } from './file-upload-utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface StoredFile {
  filename: string;
  originalName: string;
  filepath: string;
  mimetype: string;
  size: number;
}

export interface StorageStats {
  totalFiles: number;
  totalSize: number;
}

class FileUploadStorage {
  private storagePath: string;
  private uploadsDir: string;
  private tempDir: string;

  constructor() {
    this.storagePath = path.resolve(__dirname, '../../../data/storage');
    this.uploadsDir = path.join(this.storagePath, 'meeting-uploads');
    this.tempDir = path.resolve(__dirname, '../../../data/temp');
  }

  // Initialize storage directories
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.storagePath, { recursive: true });
      await fs.mkdir(this.uploadsDir, { recursive: true });
      await fs.mkdir(this.tempDir, { recursive: true });
      console.log('📁 Meeting document storage initialized');
    } catch (error) {
      console.error('❌ Failed to initialize meeting document storage:', error);
      throw error;
    }
  }

  // Store uploaded file
  async storeFile(file: Express.Multer.File): Promise<StoredFile> {
    if (!validateFileName(file.originalname)) {
      throw new Error('Invalid filename');
    }

    // Generate organized path structure
    const datePath = generateDateTimePath();
    const targetDir = path.join(this.uploadsDir, datePath);
    
    // Ensure target directory exists
    await fs.mkdir(targetDir, { recursive: true });
    
    // Generate unique filename
    const uniqueFilename = generateUniqueFilename(file.originalname);
    const targetPath = path.join(targetDir, uniqueFilename);
    const relativePath = path.join('meeting-uploads', datePath, uniqueFilename);
    
    // Move file from temp to permanent location
    await fs.rename(file.path, targetPath);
    
    // Get file stats
    const stats = await fs.stat(targetPath);
    
    return {
      filename: uniqueFilename,
      originalName: file.originalname,
      filepath: relativePath,
      mimetype: file.mimetype,
      size: stats.size
    };
  }

  // Get file data
  async getFile(filepath: string): Promise<Buffer> {
    const fullPath = path.join(this.storagePath, filepath);
    
    try {
      return await fs.readFile(fullPath);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error('File not found');
      }
      throw error;
    }
  }

  // Check if file exists
  async fileExists(filepath: string): Promise<boolean> {
    const fullPath = path.join(this.storagePath, filepath);
    
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  // Delete file
  async deleteFile(filepath: string): Promise<void> {
    const fullPath = path.join(this.storagePath, filepath);
    
    try {
      await fs.unlink(fullPath);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
      // File doesn't exist, consider it deleted
    }
  }

  // Get file stats
  async getFileStats(filepath: string): Promise<{ size: number; mtime: Date } | null> {
    const fullPath = path.join(this.storagePath, filepath);
    
    try {
      const stats = await fs.stat(fullPath);
      return {
        size: stats.size,
        mtime: stats.mtime
      };
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  // Get storage statistics
  async getStorageStats(): Promise<StorageStats> {
    let totalFiles = 0;
    let totalSize = 0;

    try {
      const scanDirectory = async (dirPath: string): Promise<void> => {
        const entries = await fs.readdir(dirPath, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = path.join(dirPath, entry.name);
          
          if (entry.isDirectory()) {
            await scanDirectory(fullPath);
          } else if (entry.isFile()) {
            const stats = await fs.stat(fullPath);
            totalFiles++;
            totalSize += stats.size;
          }
        }
      };

      await scanDirectory(this.uploadsDir);
    } catch (error) {
      console.error('Error calculating storage stats:', error);
    }

    return { totalFiles, totalSize };
  }

  // Cleanup orphaned files
  async cleanupOrphanedFiles(referencedFiles: string[]): Promise<number> {
    let deletedCount = 0;
    const referencedSet = new Set(referencedFiles);

    try {
      const scanAndCleanup = async (dirPath: string, relativePath: string = ''): Promise<void> => {
        const entries = await fs.readdir(dirPath, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = path.join(dirPath, entry.name);
          const entryRelativePath = path.join(relativePath, entry.name);
          
          if (entry.isDirectory()) {
            await scanAndCleanup(fullPath, entryRelativePath);
            
            // Try to remove empty directory
            try {
              const remainingEntries = await fs.readdir(fullPath);
              if (remainingEntries.length === 0) {
                await fs.rmdir(fullPath);
              }
            } catch {
              // Ignore errors when removing directories
            }
          } else if (entry.isFile()) {
            const fileRelativePath = path.join('meeting-uploads', entryRelativePath);
            
            if (!referencedSet.has(fileRelativePath)) {
              try {
                await fs.unlink(fullPath);
                deletedCount++;
              } catch (error) {
                console.error(`Failed to delete orphaned file ${fullPath}:`, error);
              }
            }
          }
        }
      };

      await scanAndCleanup(this.uploadsDir);
    } catch (error) {
      console.error('Error during orphaned file cleanup:', error);
    }

    return deletedCount;
  }

  // Clean up old temporary files
  async cleanupTempFiles(maxAgeHours: number = 24): Promise<number> {
    let deletedCount = 0;
    const maxAge = maxAgeHours * 60 * 60 * 1000; // Convert to milliseconds
    const now = Date.now();

    try {
      const entries = await fs.readdir(this.tempDir, { withFileTypes: true });
      
      for (const entry of entries) {
        if (entry.isFile()) {
          const fullPath = path.join(this.tempDir, entry.name);
          const stats = await fs.stat(fullPath);
          
          if (now - stats.mtime.getTime() > maxAge) {
            try {
              await fs.unlink(fullPath);
              deletedCount++;
            } catch (error) {
              console.error(`Failed to delete temp file ${fullPath}:`, error);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error during temp file cleanup:', error);
    }

    return deletedCount;
  }

  // Get absolute path for file
  getAbsolutePath(filepath: string): string {
    return path.join(this.storagePath, filepath);
  }

  // Get storage directory paths
  getStoragePaths(): {
    storagePath: string;
    uploadsDir: string;
    tempDir: string;
  } {
    return {
      storagePath: this.storagePath,
      uploadsDir: this.uploadsDir,
      tempDir: this.tempDir
    };
  }
}

// Export singleton instance
export const fileStorage = new FileUploadStorage();