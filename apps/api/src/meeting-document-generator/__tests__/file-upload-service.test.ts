// Meeting Document Generator - File Upload Service Tests
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FileUploadService } from '../file-upload-service.js';
import { validateMeetingFileType, validateFileSize } from '../file-upload-utils.js';

// Mock dependencies
vi.mock('../file-upload-storage.js', () => ({
  fileStorage: {
    storeFile: vi.fn().mockResolvedValue({
      filename: 'test_123_abc.txt',
      originalName: 'test.txt',
      filepath: 'meeting-uploads/2024/01/01/test_123_abc.txt',
      mimetype: 'text/plain',
      size: 1024
    }),
    deleteFile: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock('../lib/db.js', () => ({
  db: {
    meetingFile: {
      create: vi.fn().mockResolvedValue({
        id: 'file-123',
        filename: 'test_123_abc.txt',
        originalName: 'test.txt',
        mimeType: 'text/plain',
        size: 1024,
        processingStatus: 'PENDING'
      }),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue({}),
      delete: vi.fn().mockResolvedValue({})
    },
    uploadBatch: {
      create: vi.fn().mockResolvedValue({
        id: 'batch-123',
        status: 'COMPLETED'
      }),
      findFirst: vi.fn().mockResolvedValue(null)
    },
    project: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'project-123',
        orgId: 'org-123'
      })
    }
  }
}));

describe('FileUploadService', () => {
  let service: FileUploadService;

  beforeEach(() => {
    service = new FileUploadService();
    vi.clearAllMocks();
  });

  describe('validateMeetingFileType', () => {
    it('should accept text files', () => {
      expect(validateMeetingFileType('text/plain', 'test.txt')).toBe(true);
    });

    it('should accept PDF files', () => {
      expect(validateMeetingFileType('application/pdf', 'test.pdf')).toBe(true);
    });

    it('should accept DOCX files', () => {
      expect(validateMeetingFileType(
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'test.docx'
      )).toBe(true);
    });

    it('should accept audio files', () => {
      expect(validateMeetingFileType('audio/mpeg', 'test.mp3')).toBe(true);
      expect(validateMeetingFileType('audio/wav', 'test.wav')).toBe(true);
      expect(validateMeetingFileType('audio/mp4', 'test.m4a')).toBe(true);
    });

    it('should reject unsupported file types', () => {
      expect(validateMeetingFileType('image/jpeg', 'test.jpg')).toBe(false);
      expect(validateMeetingFileType('video/avi', 'test.avi')).toBe(false);
    });

    it('should fallback to extension check', () => {
      expect(validateMeetingFileType('application/octet-stream', 'test.txt')).toBe(true);
      expect(validateMeetingFileType('application/octet-stream', 'test.mp3')).toBe(true);
      expect(validateMeetingFileType('application/octet-stream', 'test.exe')).toBe(false);
    });
  });

  describe('validateFileSize', () => {
    it('should accept files under 100MB', () => {
      expect(validateFileSize(1024)).toBe(true); // 1KB
      expect(validateFileSize(1024 * 1024)).toBe(true); // 1MB
      expect(validateFileSize(50 * 1024 * 1024)).toBe(true); // 50MB
    });

    it('should reject files over 100MB', () => {
      expect(validateFileSize(101 * 1024 * 1024)).toBe(false); // 101MB
      expect(validateFileSize(200 * 1024 * 1024)).toBe(false); // 200MB
    });

    it('should accept exactly 100MB', () => {
      expect(validateFileSize(100 * 1024 * 1024)).toBe(true); // 100MB
    });
  });

  describe('uploadFiles', () => {
    const mockFiles = [
      {
        filename: 'test_123_abc.txt',
        originalname: 'test.txt',
        mimetype: 'text/plain',
        size: 1024,
        path: '/tmp/test.txt'
      } as Express.Multer.File
    ];

    it('should upload files successfully', async () => {
      const result = await service.uploadFiles(
        mockFiles,
        'user-123',
        'org-123',
        'project-123',
        'Test upload'
      );

      expect(result.uploadId).toBeDefined();
      expect(result.files).toHaveLength(1);
      expect(result.status).toBe('COMPLETED');
      expect(result.files[0].originalName).toBe('test.txt');
    });

    it('should handle invalid file types', async () => {
      const invalidFiles = [
        {
          filename: 'test.jpg',
          originalname: 'test.jpg',
          mimetype: 'image/jpeg',
          size: 1024,
          path: '/tmp/test.jpg'
        } as Express.Multer.File
      ];

      const result = await service.uploadFiles(
        invalidFiles,
        'user-123',
        'org-123'
      );

      expect(result.status).toBe('FAILED');
      expect(result.errors).toBeDefined();
      expect(result.errors![0]).toContain('Invalid file type');
    });

    it('should handle oversized files', async () => {
      const oversizedFiles = [
        {
          filename: 'large.mp3',
          originalname: 'large.mp3',
          mimetype: 'audio/mpeg',
          size: 101 * 1024 * 1024, // 101MB
          path: '/tmp/large.mp3'
        } as Express.Multer.File
      ];

      const result = await service.uploadFiles(
        oversizedFiles,
        'user-123',
        'org-123'
      );

      expect(result.status).toBe('FAILED');
      expect(result.errors).toBeDefined();
      expect(result.errors![0]).toContain('exceeds maximum size limit');
    });
  });
});