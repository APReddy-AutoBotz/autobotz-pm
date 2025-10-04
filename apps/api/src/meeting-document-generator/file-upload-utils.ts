// Meeting Document Generator - File Upload Utilities
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import type { UploadedFile } from '../../packages/types/src/meeting-document-generator.js';

// Meeting document generator specific file types
export const MEETING_FILE_CONFIG = {
  // Maximum file size (100MB for audio files)
  MAX_FILE_SIZE: 100 * 1024 * 1024,
  
  // Allowed MIME types for meeting document generator
  ALLOWED_MIME_TYPES: [
    // Text files
    'text/plain',
    
    // Document files
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    
    // Audio files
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
    'audio/aac',       // aac
  ],
  
  // File extensions mapping
  ALLOWED_EXTENSIONS: [
    // Text
    '.txt',
    
    // Documents
    '.pdf', '.doc', '.docx',
    
    // Audio
    '.mp3', '.wav', '.m4a', '.mp4', '.webm', '.ogg', '.flac', '.aac'
  ],
  
  // File type categories
  FILE_CATEGORIES: {
    TEXT: ['text/plain'],
    DOCUMENT: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ],
    AUDIO: [
      'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a',
      'audio/webm', 'video/mp4', 'video/webm', 'audio/ogg', 'audio/flac', 'audio/aac'
    ]
  }
} as const;

// Validate file type for meeting document generator
export function validateMeetingFileType(mimeType: string, filename: string): boolean {
  // Check MIME type
  if (MEETING_FILE_CONFIG.ALLOWED_MIME_TYPES.includes(mimeType as any)) {
    return true;
  }
  
  // Fallback to extension check
  const ext = path.extname(filename).toLowerCase();
  return MEETING_FILE_CONFIG.ALLOWED_EXTENSIONS.includes(ext as any);
}

// Validate file size
export function validateFileSize(size: number): boolean {
  return size <= MEETING_FILE_CONFIG.MAX_FILE_SIZE;
}

// Get file category
export function getFileCategory(mimeType: string): 'text' | 'document' | 'audio' | 'unknown' {
  if (MEETING_FILE_CONFIG.FILE_CATEGORIES.TEXT.includes(mimeType as any)) {
    return 'text';
  }
  if (MEETING_FILE_CONFIG.FILE_CATEGORIES.DOCUMENT.includes(mimeType as any)) {
    return 'document';
  }
  if (MEETING_FILE_CONFIG.FILE_CATEGORIES.AUDIO.includes(mimeType as any)) {
    return 'audio';
  }
  return 'unknown';
}

// Generate unique file ID
export function generateFileId(): string {
  return uuidv4();
}

// Generate organized directory structure: YYYY/MM/DD/HH
export function generateDateTimePath(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hour = String(now.getHours()).padStart(2, '0');
  
  return `${year}/${month}/${day}/${hour}`;
}

// Generate unique filename with timestamp and random suffix
export function generateUniqueFilename(originalName: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 15);
  const ext = path.extname(originalName);
  const baseName = path.basename(originalName, ext);
  
  // Sanitize filename
  const sanitizedBaseName = baseName
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .substring(0, 50);
  
  return `${sanitizedBaseName}_${timestamp}_${random}${ext}`;
}

// Calculate estimated processing time based on files
export function calculateEstimatedProcessingTime(files: UploadedFile[]): number {
  let totalTime = 0;
  
  for (const file of files) {
    const category = getFileCategory(file.mimeType);
    const sizeInMB = file.size / (1024 * 1024);
    
    switch (category) {
      case 'text':
        // Text files: ~1 second per MB
        totalTime += Math.max(1, sizeInMB * 1);
        break;
      case 'document':
        // Document files: ~5 seconds per MB
        totalTime += Math.max(2, sizeInMB * 5);
        break;
      case 'audio':
        // Audio files: ~10 seconds per MB (transcription is slow)
        totalTime += Math.max(5, sizeInMB * 10);
        break;
      default:
        // Unknown files: ~3 seconds per MB
        totalTime += Math.max(2, sizeInMB * 3);
        break;
    }
  }
  
  // Add base processing overhead
  totalTime += 10;
  
  // Return in seconds
  return Math.round(totalTime);
}

// Format file size for display
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Get file type display name
export function getFileTypeDisplayName(mimeType: string): string {
  const category = getFileCategory(mimeType);
  
  switch (category) {
    case 'text':
      return 'Text Document';
    case 'document':
      if (mimeType.includes('pdf')) return 'PDF Document';
      if (mimeType.includes('word')) return 'Word Document';
      return 'Document';
    case 'audio':
      if (mimeType.includes('mp3')) return 'MP3 Audio';
      if (mimeType.includes('wav')) return 'WAV Audio';
      if (mimeType.includes('m4a')) return 'M4A Audio';
      if (mimeType.includes('mp4')) return 'MP4 Audio/Video';
      if (mimeType.includes('webm')) return 'WebM Audio/Video';
      return 'Audio File';
    default:
      return 'Unknown File';
  }
}

// Validate file name
export function validateFileName(filename: string): boolean {
  // Check for dangerous characters
  const dangerousChars = /[<>:"/\\|?*\x00-\x1f]/;
  if (dangerousChars.test(filename)) {
    return false;
  }
  
  // Check length
  if (filename.length > 255) {
    return false;
  }
  
  // Check for reserved names (Windows)
  const reservedNames = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.|$)/i;
  if (reservedNames.test(filename)) {
    return false;
  }
  
  return true;
}