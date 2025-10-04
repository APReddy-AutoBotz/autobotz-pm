// File storage tests
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import { FileStorage } from '../storage.js';
import { FILE_CONFIG } from '../config.js';

// Mock file for testing
const createMockFile = (filename: string, size: number = 1024): Express.Multer.File => ({
  fieldname: 'file',
  originalname: filename,
  encoding: '7bit',
  mimetype: 'text/plain',
  size,
  destination: '/tmp',
  filename: `temp_${Date.now()}_${Math.random().toString(36).substring(2)}.txt`,
  path: `/tmp/temp_${Date.now()}_${Math.random().toString(36).substring(2)}.txt`,
  buffer: Buffer.from('test content'),
  stream: {} as any
});

describe('FileStorage', () => {
  let storage: FileStorage;
  let testDir: string;

  beforeEach(async () => {
    // Create a temporary test directory
    testDir = path.join(process.cwd(), 'test-storage');
    
    // Mock FILE_CONFIG.STORAGE_PATH to use test directory
    vi.spyOn(FILE_CONFIG, 'STORAGE_PATH', 'get').mockReturnValue(testDir);
    
    storage = new FileStorage();
    await storage.initialize();
  });

  afterEach(async () => {
    // Clean up test directory
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
    vi.restoreAllMocks();
  });

  describe('initialize', () => {
    it('should create storage directories', async () => {
      const uploadsPath = path.join(testDir, 'uploads');
      const tempPath = path.join(testDir, 'temp');

      // Check directories exist
      await expect(fs.access(uploadsPath)).resolves.not.toThrow();
      await expect(fs.access(tempPath)).resolves.not.toThrow();
    });
  });

  describe('storeFile', () => {
    it('should store file with organized directory structure', async () => {
      const mockFile = createMockFile('test.txt');
      
      // Create the temp file that multer would create
      await fs.mkdir(path.dirname(mockFile.path), { recursive: true });
      await fs.writeFile(mockFile.path, 'test content');

      const result = await storage.storeFile(mockFile);

      expect(result.filename).toMatch(/^test_\d+_[a-z0-9]+\.txt$/);
      expect(result.originalName).toBe('test.txt');
      expect(result.filepath).toMatch(/^\d{4}\/\d{2}\/\d{2}\/test_\d+_[a-z0-9]+\.txt$/);
      expect(result.mimetype).toBe('text/plain');
      expect(result.size).toBe(1024);
      expect(result.uploadDate).toBeInstanceOf(Date);

      // Verify file exists in storage
      const exists = await storage.fileExists(result.filepath);
      expect(exists).toBe(true);
    });

    it('should handle file move errors', async () => {
      const mockFile = createMockFile('test.txt');
      mockFile.path = '/nonexistent/path/file.txt';

      await expect(storage.storeFile(mockFile)).rejects.toThrow();
    });
  });

  describe('generateSignedUrl', () => {
    it('should generate valid signed URL', () => {
      const filepath = '2024/01/15/test.txt';
      const signedUrl = storage.generateSignedUrl(filepath);

      expect(signedUrl.url).toMatch(/^\/files\/download\/[a-f0-9]{64}$/);
      expect(signedUrl.expiresAt).toBeInstanceOf(Date);
      expect(signedUrl.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('should generate unique tokens for same filepath', () => {
      const filepath = '2024/01/15/test.txt';
      const url1 = storage.generateSignedUrl(filepath);
      const url2 = storage.generateSignedUrl(filepath);

      expect(url1.url).not.toBe(url2.url);
    });
  });

  describe('verifySignedUrl', () => {
    it('should verify valid signed URL token', () => {
      const filepath = '2024/01/15/test.txt';
      const signedUrl = storage.generateSignedUrl(filepath);
      const token = signedUrl.url.split('/').pop()!;

      const verifiedPath = storage.verifySignedUrl(token);
      expect(verifiedPath).toBe(filepath);
    });

    it('should reject invalid token', () => {
      const invalidToken = 'invalid-token';
      const verifiedPath = storage.verifySignedUrl(invalidToken);
      expect(verifiedPath).toBe(null);
    });

    it('should reject expired token', () => {
      const filepath = '2024/01/15/test.txt';
      const signedUrl = storage.generateSignedUrl(filepath);
      const token = signedUrl.url.split('/').pop()!;

      // Mock expired time
      vi.setSystemTime(new Date(Date.now() + FILE_CONFIG.SIGNED_URL_EXPIRY + 1000));

      const verifiedPath = storage.verifySignedUrl(token);
      expect(verifiedPath).toBe(null);
    });
  });

  describe('getFile', () => {
    it('should retrieve stored file', async () => {
      const filepath = '2024/01/15/test.txt';
      const content = 'test file content';
      const fullPath = path.join(testDir, 'uploads', filepath);

      // Create file
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, content);

      const data = await storage.getFile(filepath);
      expect(data.toString()).toBe(content);
    });

    it('should throw error for non-existent file', async () => {
      const filepath = 'nonexistent/file.txt';
      await expect(storage.getFile(filepath)).rejects.toThrow('File not found');
    });
  });

  describe('fileExists', () => {
    it('should return true for existing file', async () => {
      const filepath = '2024/01/15/test.txt';
      const fullPath = path.join(testDir, 'uploads', filepath);

      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, 'content');

      const exists = await storage.fileExists(filepath);
      expect(exists).toBe(true);
    });

    it('should return false for non-existent file', async () => {
      const filepath = 'nonexistent/file.txt';
      const exists = await storage.fileExists(filepath);
      expect(exists).toBe(false);
    });
  });

  describe('deleteFile', () => {
    it('should delete existing file', async () => {
      const filepath = '2024/01/15/test.txt';
      const fullPath = path.join(testDir, 'uploads', filepath);

      // Create file
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, 'content');

      await storage.deleteFile(filepath);

      const exists = await storage.fileExists(filepath);
      expect(exists).toBe(false);
    });

    it('should handle deletion of non-existent file gracefully', async () => {
      const filepath = 'nonexistent/file.txt';
      await expect(storage.deleteFile(filepath)).resolves.not.toThrow();
    });
  });

  describe('cleanupOrphanedFiles', () => {
    it('should delete orphaned files', async () => {
      // Create some test files
      const file1 = '2024/01/15/file1.txt';
      const file2 = '2024/01/15/file2.txt';
      const file3 = '2024/01/15/file3.txt';

      for (const filepath of [file1, file2, file3]) {
        const fullPath = path.join(testDir, 'uploads', filepath);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, 'content');
      }

      // Only file1 and file2 are referenced
      const referencedFiles = [file1, file2];
      const deletedCount = await storage.cleanupOrphanedFiles(referencedFiles);

      expect(deletedCount).toBe(1);
      expect(await storage.fileExists(file1)).toBe(true);
      expect(await storage.fileExists(file2)).toBe(true);
      expect(await storage.fileExists(file3)).toBe(false);
    });
  });

  describe('getStorageStats', () => {
    it('should return storage statistics', async () => {
      // Create some test files
      const files = [
        { path: '2024/01/15/file1.txt', size: 100 },
        { path: '2024/01/15/file2.txt', size: 200 },
        { path: '2024/01/16/file3.txt', size: 300 }
      ];

      for (const file of files) {
        const fullPath = path.join(testDir, 'uploads', file.path);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, 'x'.repeat(file.size));
      }

      const stats = await storage.getStorageStats();
      expect(stats.totalFiles).toBe(3);
      expect(stats.totalSize).toBe(600);
    });

    it('should handle empty storage', async () => {
      const stats = await storage.getStorageStats();
      expect(stats.totalFiles).toBe(0);
      expect(stats.totalSize).toBe(0);
    });
  });
});
